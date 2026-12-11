import bcrypt from 'bcryptjs';
import crypto from 'crypto';
import jwt from 'jsonwebtoken';
import { env } from '../../config/env';
import { ISession, SessionModel } from '../../models/Session.model';
import { IUser, UserModel } from '../../models/User.model';
import { recordAuditEvent } from '../../services/audit.service';
import { generateOpaqueToken, sha256 } from '../../utils/crypto';
import { Errors } from '../../utils/errors';

const BCRYPT_ROUNDS = env.NODE_ENV === 'test' ? 6 : 12;

export interface IssuedAuthTokens {
  accessToken: string;
  refreshToken: string;
  csrfToken: string;
  sessionId: string;
  expiresAt: Date;
}

function signAccessToken(user: IUser, sessionId: string): string {
  return jwt.sign(
    {
      sub: user._id.toString(),
      sid: sessionId,
      role: user.role,
      type: 'access'
    },
    env.ACCESS_TOKEN_SECRET,
    { expiresIn: `${env.ACCESS_TOKEN_TTL_MIN}m` }
  );
}

export function sanitizeUser(user: IUser) {
  return {
    id: user._id.toString(),
    name: user.name,
    email: user.email,
    status: user.status,
    role: user.role,
    emailVerifiedAt: user.emailVerifiedAt,
    preferences: user.preferences,
    createdAt: user.createdAt
  };
}

export async function registerUser(
  input: { name: string; email: string; password: string },
  ctx: { requestId: string; ip?: string; userAgent?: string }
) {
  const normalizedEmail = input.email.trim().toLowerCase();
  const existing = await UserModel.findOne({ email: normalizedEmail }).select('_id');
  if (existing) {
    // Reject duplicate normalized email (PDF 03 acceptance test) with safe conflict message
    throw Errors.conflict('Unable to create account with these details');
  }

  const passwordHash = await bcrypt.hash(input.password, BCRYPT_ROUNDS);
  const rawVerifyToken = generateOpaqueToken(24);
  const user = await UserModel.create({
    name: input.name.trim(),
    email: normalizedEmail,
    passwordHash,
    status: 'active',
    role: 'user',
    emailVerificationTokenHash: sha256(rawVerifyToken),
    emailVerificationExpiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000)
  });

  const tokens = await createSessionForUser(user, ctx);

  await recordAuditEvent({
    userId: user._id.toString(),
    action: 'auth.register',
    resourceType: 'user',
    resourceId: user._id.toString(),
    requestId: ctx.requestId,
    ip: ctx.ip
  });

  return {
    user: sanitizeUser(user),
    tokens,
    // In non-production dev/test environments, return verificationToken hint for testability if needed?
    // PDF 03 says never expose raw tokens unnecessarily; keep verification email flow clean.
    verificationPending: true
  };
}

async function createSessionForUser(
  user: IUser,
  ctx: { ip?: string; userAgent?: string; familyId?: string }
): Promise<IssuedAuthTokens> {
  const rawRefresh = generateOpaqueToken(48);
  const familyId = ctx.familyId || crypto.randomUUID();
  const expiresAt = new Date(Date.now() + env.REFRESH_TOKEN_TTL_DAYS * 24 * 60 * 60 * 1000);

  const session = await SessionModel.create({
    userId: user._id,
    refreshTokenHash: sha256(rawRefresh),
    familyId,
    userAgent: (ctx.userAgent || 'unknown').slice(0, 256),
    ipHash: ctx.ip ? sha256(ctx.ip) : '',
    expiresAt,
    revokedAt: null,
    lastUsedAt: new Date()
  });

  const accessToken = signAccessToken(user, session._id.toString());
  const csrfToken = generateOpaqueToken(24);

  return {
    accessToken,
    refreshToken: rawRefresh,
    csrfToken,
    sessionId: session._id.toString(),
    expiresAt
  };
}

export async function loginUser(
  input: { email: string; password: string },
  ctx: { requestId: string; ip?: string; userAgent?: string }
) {
  const normalizedEmail = input.email.trim().toLowerCase();
  const user = await UserModel.findOne({ email: normalizedEmail }).select('+passwordHash');

  if (!user || user.status !== 'active') {
    await recordAuditEvent({
      action: 'auth.login_failed',
      resourceType: 'auth',
      requestId: ctx.requestId,
      ip: ctx.ip,
      metadata: { reason: 'invalid_credentials' }
    });
    throw Errors.unauthenticated('Invalid email or password');
  }

  const validPassword = await bcrypt.compare(input.password, user.passwordHash);
  if (!validPassword) {
    await recordAuditEvent({
      userId: user._id.toString(),
      action: 'auth.login_failed',
      resourceType: 'auth',
      requestId: ctx.requestId,
      ip: ctx.ip,
      metadata: { reason: 'invalid_credentials' }
    });
    throw Errors.unauthenticated('Invalid email or password');
  }

  const tokens = await createSessionForUser(user, ctx);

  await recordAuditEvent({
    userId: user._id.toString(),
    action: 'auth.login_success',
    resourceType: 'session',
    resourceId: tokens.sessionId,
    requestId: ctx.requestId,
    ip: ctx.ip
  });

  return {
    user: sanitizeUser(user),
    tokens
  };
}

export async function rotateRefreshSession(
  rawRefreshToken: string | undefined,
  ctx: { requestId: string; ip?: string; userAgent?: string }
) {
  if (!rawRefreshToken) {
    throw Errors.unauthenticated('Refresh token missing');
  }

  const tokenHash = sha256(rawRefreshToken);
  const existingSession = await SessionModel.findOne({ refreshTokenHash: tokenHash }).select(
    '+refreshTokenHash'
  );

  if (!existingSession) {
    throw Errors.unauthenticated('Invalid refresh session');
  }

  // Reuse detection: if token was already revoked, revoke entire rotation family!
  if (existingSession.revokedAt !== null) {
    await SessionModel.updateMany(
      { familyId: existingSession.familyId, revokedAt: null },
      { $set: { revokedAt: new Date() } }
    );
    await recordAuditEvent({
      userId: existingSession.userId.toString(),
      action: 'auth.refresh_reuse_detected',
      resourceType: 'session_family',
      resourceId: existingSession.familyId,
      requestId: ctx.requestId,
      ip: ctx.ip
    });
    throw Errors.unauthenticated('Refresh session revoked due to reuse detection');
  }

  if (existingSession.expiresAt <= new Date()) {
    await SessionModel.updateOne(
      { _id: existingSession._id },
      { $set: { revokedAt: new Date() } }
    );
    throw Errors.unauthenticated('Refresh session expired');
  }

  const user = await UserModel.findById(existingSession.userId);
  if (!user || user.status !== 'active') {
    throw Errors.unauthenticated('User account is not active');
  }

  // Atomically revoke old session (prevents concurrent double-use race!)
  const revoked = await SessionModel.findOneAndUpdate(
    { _id: existingSession._id, revokedAt: null },
    { $set: { revokedAt: new Date(), lastUsedAt: new Date() } },
    { new: true }
  );

  if (!revoked) {
    await SessionModel.updateMany(
      { familyId: existingSession.familyId, revokedAt: null },
      { $set: { revokedAt: new Date() } }
    );
    throw Errors.unauthenticated('Concurrent refresh detected; session family revoked');
  }

  const tokens = await createSessionForUser(user, {
    ...ctx,
    familyId: existingSession.familyId
  });

  return {
    user: sanitizeUser(user),
    tokens
  };
}

export async function logoutSingleSession(
  rawRefreshToken: string | undefined,
  sessionId: string | undefined,
  userId: string | undefined,
  ctx: { requestId: string; ip?: string }
) {
  if (sessionId && userId) {
    await SessionModel.updateOne(
      { _id: sessionId, userId, revokedAt: null },
      { $set: { revokedAt: new Date() } }
    );
  } else if (rawRefreshToken) {
    await SessionModel.updateOne(
      { refreshTokenHash: sha256(rawRefreshToken), revokedAt: null },
      { $set: { revokedAt: new Date() } }
    );
  }

  if (userId) {
    await recordAuditEvent({
      userId,
      action: 'auth.logout',
      resourceType: 'session',
      resourceId: sessionId || null,
      requestId: ctx.requestId,
      ip: ctx.ip
    });
  }
}

export async function logoutAllSessions(
  userId: string,
  ctx: { requestId: string; ip?: string }
) {
  const result = await SessionModel.updateMany(
    { userId, revokedAt: null },
    { $set: { revokedAt: new Date() } }
  );

  await recordAuditEvent({
    userId,
    action: 'auth.logout_all',
    resourceType: 'session',
    requestId: ctx.requestId,
    ip: ctx.ip,
    metadata: { revokedCount: result.modifiedCount }
  });

  return { revokedCount: result.modifiedCount };
}

export async function listActiveSessions(userId: string, currentSessionId: string) {
  const sessions = await SessionModel.find({
    userId,
    revokedAt: null,
    expiresAt: { $gt: new Date() }
  })
    .sort({ lastUsedAt: -1 })
    .lean<ISession[]>();

  return sessions.map((s) => ({
    id: s._id.toString(),
    userAgent: s.userAgent,
    createdAt: s.createdAt,
    lastUsedAt: s.lastUsedAt,
    expiresAt: s.expiresAt,
    current: s._id.toString() === currentSessionId
  }));
}

export async function revokeSessionById(
  userId: string,
  sessionId: string,
  ctx: { requestId: string; ip?: string }
) {
  const session = await SessionModel.findOneAndUpdate(
    { _id: sessionId, userId, revokedAt: null },
    { $set: { revokedAt: new Date() } },
    { new: true }
  );

  if (!session) {
    throw Errors.notFound('Session not found');
  }

  await recordAuditEvent({
    userId,
    action: 'auth.session_revoked',
    resourceType: 'session',
    resourceId: sessionId,
    requestId: ctx.requestId,
    ip: ctx.ip
  });
}

export async function verifyEmailToken(
  rawToken: string,
  ctx: { requestId: string; ip?: string }
) {
  const tokenHash = sha256(rawToken);
  const user = await UserModel.findOne({
    emailVerificationTokenHash: tokenHash,
    emailVerificationExpiresAt: { $gt: new Date() }
  });

  if (!user) {
    throw Errors.badRequest('Verification link is invalid or expired');
  }

  user.emailVerifiedAt = new Date();
  user.emailVerificationTokenHash = null;
  user.emailVerificationExpiresAt = null;
  await user.save();

  await recordAuditEvent({
    userId: user._id.toString(),
    action: 'auth.email_verified',
    resourceType: 'user',
    resourceId: user._id.toString(),
    requestId: ctx.requestId,
    ip: ctx.ip
  });

  return { verified: true };
}

export async function requestPasswordReset(
  email: string,
  ctx: { requestId: string; ip?: string }
): Promise<{ message: string; devResetToken?: string }> {
  const normalizedEmail = email.trim().toLowerCase();
  const user = await UserModel.findOne({ email: normalizedEmail, status: 'active' });

  let devResetToken: string | undefined;

  if (user) {
    const rawToken = generateOpaqueToken(32);
    user.passwordResetTokenHash = sha256(rawToken);
    user.passwordResetExpiresAt = new Date(Date.now() + 30 * 60 * 1000);
    await user.save();

    await recordAuditEvent({
      userId: user._id.toString(),
      action: 'auth.password_reset_requested',
      resourceType: 'user',
      resourceId: user._id.toString(),
      requestId: ctx.requestId,
      ip: ctx.ip
    });

    if (env.NODE_ENV === 'test') {
      devResetToken = rawToken;
    }
  }

  // Always generic message so email existence is never leaked
  return {
    message: 'If an account matches that email, password reset instructions have been sent.',
    ...(devResetToken ? { devResetToken } : {})
  };
}

export async function resetPasswordWithToken(
  input: { token: string; newPassword: string },
  ctx: { requestId: string; ip?: string }
) {
  const tokenHash = sha256(input.token);
  const user = await UserModel.findOne({
    passwordResetTokenHash: tokenHash,
    passwordResetExpiresAt: { $gt: new Date() },
    status: 'active'
  }).select('+passwordResetTokenHash +passwordResetExpiresAt');

  if (!user) {
    throw Errors.badRequest('Password reset token is invalid or has expired');
  }

  user.passwordHash = await bcrypt.hash(input.newPassword, BCRYPT_ROUNDS);
  user.passwordResetTokenHash = null;
  user.passwordResetExpiresAt = null;
  await user.save();

  // Revoke all existing sessions on password reset
  await SessionModel.updateMany(
    { userId: user._id, revokedAt: null },
    { $set: { revokedAt: new Date() } }
  );

  await recordAuditEvent({
    userId: user._id.toString(),
    action: 'auth.password_reset_completed',
    resourceType: 'user',
    resourceId: user._id.toString(),
    requestId: ctx.requestId,
    ip: ctx.ip
  });

  return { reset: true };
}
