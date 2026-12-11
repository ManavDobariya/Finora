import { NextFunction, Request, Response } from 'express';
import { env } from '../config/env';
import { safeTimingEqual } from '../utils/crypto';
import { Errors } from '../utils/errors';
import { COOKIE_NAMES } from './auth';

const SAFE_METHODS = new Set(['GET', 'HEAD', 'OPTIONS']);
const CSRF_EXEMPT_PATHS = new Set([
  '/api/v1/auth/login',
  '/api/v1/auth/register',
  '/api/v1/auth/forgot-password',
  '/api/v1/auth/reset-password',
  '/api/v1/auth/verify-email'
]);

export function csrfAndOriginProtection(
  req: Request,
  _res: Response,
  next: NextFunction
): void {
  if (SAFE_METHODS.has(req.method)) {
    next();
    return;
  }

  // Origin allowlist check when Origin header is present (browsers always send it on CORS/POST)
  const origin = req.header('Origin');
  if (origin && !env.corsOriginsList.includes(origin)) {
    next(Errors.forbidden('Disallowed request origin'));
    return;
  }

  // If request relies on cookies (no Bearer Authorization header) and is not a pre-auth route,
  // enforce double-submit CSRF token when a session or csrf cookie is present.
  const hasBearer = req.header('Authorization')?.startsWith('Bearer ');
  if (hasBearer || CSRF_EXEMPT_PATHS.has(req.path)) {
    next();
    return;
  }

  const hasSessionCookie =
    Boolean(req.cookies?.[COOKIE_NAMES.access]) || Boolean(req.cookies?.[COOKIE_NAMES.refresh]);
  if (hasSessionCookie) {
    const cookieToken = req.cookies?.[COOKIE_NAMES.csrf];
    const headerToken = req.header('X-CSRF-Token');
    if (!cookieToken || !headerToken || !safeTimingEqual(String(cookieToken), String(headerToken))) {
      next(Errors.forbidden('Invalid or missing CSRF token'));
      return;
    }
  }

  next();
}
