import { Router } from 'express';
import { requireAuth } from '../../middleware/auth';
import { authRateLimiter } from '../../middleware/rateLimits';
import { validate } from '../../middleware/validate';
import {
  forgotPasswordController,
  listSessionsController,
  loginController,
  logoutAllController,
  logoutController,
  refreshController,
  registerController,
  resetPasswordController,
  revokeSessionController,
  verifyEmailController
} from './auth.controller';
import {
  forgotPasswordSchema,
  loginSchema,
  registerSchema,
  resetPasswordSchema,
  sessionIdParamsSchema,
  verifyEmailSchema
} from './auth.validation';

export const authRouter = Router();

authRouter.post('/register', authRateLimiter, validate({ body: registerSchema }), registerController);
authRouter.post('/login', authRateLimiter, validate({ body: loginSchema }), loginController);
authRouter.post('/refresh', authRateLimiter, refreshController);
authRouter.post('/logout', logoutController);
authRouter.post('/logout-all', requireAuth, logoutAllController);
authRouter.post('/verify-email', authRateLimiter, validate({ body: verifyEmailSchema }), verifyEmailController);
authRouter.post(
  '/forgot-password',
  authRateLimiter,
  validate({ body: forgotPasswordSchema }),
  forgotPasswordController
);
authRouter.post(
  '/reset-password',
  authRateLimiter,
  validate({ body: resetPasswordSchema }),
  resetPasswordController
);
authRouter.get('/sessions', requireAuth, listSessionsController);
authRouter.delete(
  '/sessions/:sessionId',
  requireAuth,
  validate({ params: sessionIdParamsSchema }),
  revokeSessionController
);
