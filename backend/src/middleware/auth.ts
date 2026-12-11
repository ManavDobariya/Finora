import { NextFunction, Request, Response } from 'express';
import jwt from 'jsonwebtoken';
import { env } from '../config/env';
import { SessionModel } from '../models/Session.model';
import { UserModel } from '../models/User.model';
import { Errors } from '../utils/errors';

interface AccessJwtPayload {
  sub: string;
  sid: string;
  role: 'user' | 'admin';
  type: 'access';
}

export const COOKIE_NAMES = {
  access: 'finora_access',
  refresh: 'finora_refresh',
  csrf: 'finora_csrf'
} as const;

export async function requireAuth(
  req: Request,
  _res: Response,
  next: NextFunction
): Promise<void> {
  try {
    let token: string | undefined = req.cookies?.[COOKIE_NAMES.access];
    if (!token) {
      const authHeader = req.header('Authorization');
      if (authHeader?.startsWith('Bearer ')) {
        token = authHeader.slice(7).trim();
      }
    }

    if (!token) {
      next(Errors.unauthenticated('Authentication required'));
      return;
    }

    let decoded: AccessJwtPayload;
    try {
      decoded = jwt.verify(token, env.ACCESS_TOKEN_SECRET) as AccessJwtPayload;
    } catch {
      next(Errors.unauthenticated('Invalid or expired session token'));
      return;
    }

    if (decoded.type !== 'access' || !decoded.sub || !decoded.sid) {
      next(Errors.unauthenticated('Invalid session credential'));
      return;
    }

    const [user, session] = await Promise.all([
      UserModel.findById(decoded.sub).select('status role'),
      SessionModel.findOne({
        _id: decoded.sid,
        userId: decoded.sub,
        revokedAt: null,
        expiresAt: { $gt: new Date() }
      }).select('_id')
    ]);

    if (!user || user.status !== 'active' || !session) {
      next(Errors.unauthenticated('Session is no longer active'));
      return;
    }

    req.auth = {
      userId: user._id.toString(),
      sessionId: session._id.toString(),
      role: user.role
    };
    next();
  } catch (err) {
    next(err);
  }
}

export function requireRole(...roles: Array<'user' | 'admin'>) {
  return (req: Request, _res: Response, next: NextFunction): void => {
    if (!req.auth) {
      next(Errors.unauthenticated());
      return;
    }
    if (!roles.includes(req.auth.role)) {
      next(Errors.forbidden());
      return;
    }
    next();
  };
}
