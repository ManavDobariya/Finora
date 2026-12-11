import { NextFunction, Request, Response } from 'express';
import { env } from '../../config/env';
import { COOKIE_NAMES } from '../../middleware/auth';
import { sendSuccess } from '../../middleware/response';
import {
  IssuedAuthTokens,
  listActiveSessions,
  loginUser,
  logoutAllSessions,
  logoutSingleSession,
  registerUser,
  requestPasswordReset,
  resetPasswordWithToken,
  revokeSessionById,
  rotateRefreshSession,
  verifyEmailToken
} from './auth.service';

function setAuthCookies(res: Response, tokens: IssuedAuthTokens): void {
  const secure = env.COOKIE_SECURE;
  res.cookie(COOKIE_NAMES.access, tokens.accessToken, {
    httpOnly: true,
    secure,
    sameSite: 'lax',
    path: '/api/v1',
    maxAge: env.ACCESS_TOKEN_TTL_MIN * 60 * 1000
  });
  res.cookie(COOKIE_NAMES.refresh, tokens.refreshToken, {
    httpOnly: true,
    secure,
    sameSite: 'lax',
    path: '/api/v1/auth',
    maxAge: env.REFRESH_TOKEN_TTL_DAYS * 24 * 60 * 60 * 1000
  });
  res.cookie(COOKIE_NAMES.csrf, tokens.csrfToken, {
    httpOnly: false, // readable by frontend JS to send in X-CSRF-Token header
    secure,
    sameSite: 'lax',
    path: '/',
    maxAge: env.REFRESH_TOKEN_TTL_DAYS * 24 * 60 * 60 * 1000
  });
}

function clearAuthCookies(res: Response): void {
  res.clearCookie(COOKIE_NAMES.access, { path: '/api/v1' });
  res.clearCookie(COOKIE_NAMES.refresh, { path: '/api/v1/auth' });
  res.clearCookie(COOKIE_NAMES.csrf, { path: '/' });
}

export async function registerController(req: Request, res: Response, next: NextFunction) {
  try {
    const result = await registerUser(req.body, {
      requestId: req.requestId,
      ip: req.ip,
      userAgent: req.header('user-agent')
    });
    setAuthCookies(res, result.tokens);
    sendSuccess(
      res,
      req,
      {
        user: result.user,
        csrfToken: result.tokens.csrfToken,
        verificationPending: result.verificationPending
      },
      201
    );
  } catch (err) {
    next(err);
  }
}

export async function loginController(req: Request, res: Response, next: NextFunction) {
  try {
    const result = await loginUser(req.body, {
      requestId: req.requestId,
      ip: req.ip,
      userAgent: req.header('user-agent')
    });
    setAuthCookies(res, result.tokens);
    sendSuccess(res, req, {
      user: result.user,
      csrfToken: result.tokens.csrfToken
    });
  } catch (err) {
    next(err);
  }
}

export async function refreshController(req: Request, res: Response, next: NextFunction) {
  try {
    const rawRefresh = req.cookies?.[COOKIE_NAMES.refresh];
    const result = await rotateRefreshSession(rawRefresh, {
      requestId: req.requestId,
      ip: req.ip,
      userAgent: req.header('user-agent')
    });
    setAuthCookies(res, result.tokens);
    sendSuccess(res, req, {
      user: result.user,
      csrfToken: result.tokens.csrfToken
    });
  } catch (err) {
    clearAuthCookies(res);
    next(err);
  }
}

export async function logoutController(req: Request, res: Response, next: NextFunction) {
  try {
    await logoutSingleSession(
      req.cookies?.[COOKIE_NAMES.refresh],
      req.auth?.sessionId,
      req.auth?.userId,
      { requestId: req.requestId, ip: req.ip }
    );
    clearAuthCookies(res);
    sendSuccess(res, req, { loggedOut: true });
  } catch (err) {
    next(err);
  }
}

export async function logoutAllController(req: Request, res: Response, next: NextFunction) {
  try {
    const result = await logoutAllSessions(req.auth!.userId, {
      requestId: req.requestId,
      ip: req.ip
    });
    clearAuthCookies(res);
    sendSuccess(res, req, result);
  } catch (err) {
    next(err);
  }
}

export async function verifyEmailController(req: Request, res: Response, next: NextFunction) {
  try {
    const result = await verifyEmailToken(req.body.token, {
      requestId: req.requestId,
      ip: req.ip
    });
    sendSuccess(res, req, result);
  } catch (err) {
    next(err);
  }
}

export async function forgotPasswordController(req: Request, res: Response, next: NextFunction) {
  try {
    const result = await requestPasswordReset(req.body.email, {
      requestId: req.requestId,
      ip: req.ip
    });
    sendSuccess(res, req, result);
  } catch (err) {
    next(err);
  }
}

export async function resetPasswordController(req: Request, res: Response, next: NextFunction) {
  try {
    const result = await resetPasswordWithToken(req.body, {
      requestId: req.requestId,
      ip: req.ip
    });
    clearAuthCookies(res);
    sendSuccess(res, req, result);
  } catch (err) {
    next(err);
  }
}

export async function listSessionsController(req: Request, res: Response, next: NextFunction) {
  try {
    const sessions = await listActiveSessions(req.auth!.userId, req.auth!.sessionId);
    sendSuccess(res, req, { sessions });
  } catch (err) {
    next(err);
  }
}

export async function revokeSessionController(req: Request, res: Response, next: NextFunction) {
  try {
    await revokeSessionById(req.auth!.userId, String(req.params.sessionId), {
      requestId: req.requestId,
      ip: req.ip
    });
    sendSuccess(res, req, { revoked: true });
  } catch (err) {
    next(err);
  }
}
