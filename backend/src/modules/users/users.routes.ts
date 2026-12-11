import bcrypt from 'bcryptjs';
import { NextFunction, Request, Response, Router } from 'express';
import { COOKIE_NAMES, requireAuth } from '../../middleware/auth';
import { sendSuccess } from '../../middleware/response';
import { validate } from '../../middleware/validate';
import { BudgetModel } from '../../models/Budget.model';
import { CategoryModel } from '../../models/Category.model';
import { SessionModel } from '../../models/Session.model';
import { TransactionModel } from '../../models/Transaction.model';
import { UserModel } from '../../models/User.model';
import { WalletModel } from '../../models/Wallet.model';
import { recordAuditEvent } from '../../services/audit.service';
import { Errors } from '../../utils/errors';
import { sanitizeUser } from '../auth/auth.service';
import { changePasswordSchema, updateMeSchema } from './users.validation';

export const usersRouter = Router();

usersRouter.use(requireAuth);

usersRouter.get('/me', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const user = await UserModel.findOne({ _id: req.auth!.userId, status: 'active' });
    if (!user) throw Errors.notFound('User not found');
    sendSuccess(res, req, { user: sanitizeUser(user) });
  } catch (err) {
    next(err);
  }
});

usersRouter.patch(
  '/me',
  validate({ body: updateMeSchema }),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const user = await UserModel.findOne({ _id: req.auth!.userId, status: 'active' });
      if (!user) throw Errors.notFound('User not found');

      if (req.body.name !== undefined) {
        user.name = req.body.name;
      }
      if (req.body.preferences) {
        if (req.body.preferences.theme !== undefined) {
          user.preferences.theme = req.body.preferences.theme;
        }
        if (req.body.preferences.notificationsEnabled !== undefined) {
          user.preferences.notificationsEnabled = req.body.preferences.notificationsEnabled;
        }
        if (req.body.preferences.budgetAlertThresholdPercent !== undefined) {
          user.preferences.budgetAlertThresholdPercent =
            req.body.preferences.budgetAlertThresholdPercent;
        }
      }
      await user.save();

      await recordAuditEvent({
        userId: req.auth!.userId,
        action: 'user.profile_updated',
        resourceType: 'user',
        resourceId: req.auth!.userId,
        requestId: req.requestId,
        ip: req.ip
      });

      sendSuccess(res, req, { user: sanitizeUser(user) });
    } catch (err) {
      next(err);
    }
  }
);

usersRouter.post(
  '/me/change-password',
  validate({ body: changePasswordSchema }),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const user = await UserModel.findOne({ _id: req.auth!.userId, status: 'active' }).select(
        '+passwordHash'
      );
      if (!user) throw Errors.notFound('User not found');

      const valid = await bcrypt.compare(req.body.currentPassword, user.passwordHash);
      if (!valid) {
        throw Errors.unauthenticated('Current password is incorrect');
      }

      user.passwordHash = await bcrypt.hash(req.body.newPassword, 12);
      await user.save();

      await recordAuditEvent({
        userId: req.auth!.userId,
        action: 'user.password_changed',
        resourceType: 'user',
        resourceId: req.auth!.userId,
        requestId: req.requestId,
        ip: req.ip
      });

      sendSuccess(res, req, { changed: true });
    } catch (err) {
      next(err);
    }
  }
);

usersRouter.get('/me/export', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const userId = req.auth!.userId;
    const [user, wallets, categories, transactions, budgets] = await Promise.all([
      UserModel.findById(userId).lean(),
      WalletModel.find({ userId }).lean(),
      CategoryModel.find({ userId }).lean(),
      TransactionModel.find({ userId }).sort({ occurredAt: -1 }).lean(),
      BudgetModel.find({ userId }).lean()
    ]);

    await recordAuditEvent({
      userId,
      action: 'user.data_exported',
      resourceType: 'user',
      resourceId: userId,
      requestId: req.requestId,
      ip: req.ip
    });

    sendSuccess(res, req, {
      exportedAt: new Date().toISOString(),
      user: user
        ? {
            id: user._id.toString(),
            name: user.name,
            email: user.email,
            preferences: user.preferences,
            createdAt: user.createdAt
          }
        : null,
      wallets,
      categories,
      transactions,
      budgets
    });
  } catch (err) {
    next(err);
  }
});

usersRouter.delete('/me', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const userId = req.auth!.userId;
    await UserModel.updateOne(
      { _id: userId },
      { $set: { status: 'deleted' } }
    );
    await SessionModel.updateMany(
      { userId, revokedAt: null },
      { $set: { revokedAt: new Date() } }
    );

    await recordAuditEvent({
      userId,
      action: 'user.account_deleted',
      resourceType: 'user',
      resourceId: userId,
      requestId: req.requestId,
      ip: req.ip
    });

    res.clearCookie(COOKIE_NAMES.access, { path: '/api/v1' });
    res.clearCookie(COOKIE_NAMES.refresh, { path: '/api/v1/auth' });
    res.clearCookie(COOKIE_NAMES.csrf, { path: '/' });

    sendSuccess(res, req, { deleted: true });
  } catch (err) {
    next(err);
  }
});
