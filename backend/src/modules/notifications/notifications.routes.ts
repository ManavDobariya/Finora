import { NextFunction, Request, Response, Router } from 'express';
import { z } from 'zod';
import { requireAuth } from '../../middleware/auth';
import { sendSuccess } from '../../middleware/response';
import { validate } from '../../middleware/validate';
import { NotificationModel } from '../../models/Notification.model';
import { Errors } from '../../utils/errors';
import { evaluateBudgetsForUser } from '../budgets/budgets.service';
import { evaluateUpcomingRemindersForUser } from './notifications.service';

const notificationParamsSchema = z.object({
  notificationId: z.string().regex(/^[0-9a-fA-F]{24}$/, 'Invalid notificationId')
});

export const notificationsRouter = Router();
notificationsRouter.use(requireAuth);

notificationsRouter.get('/', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const userId = req.auth!.userId;
    const onlyUnread = req.query.unread === 'true';
    const filter: Record<string, unknown> = { userId };
    if (onlyUnread) filter.readAt = null;

    const [items, unreadCount] = await Promise.all([
      NotificationModel.find(filter).sort({ createdAt: -1 }).limit(50),
      NotificationModel.countDocuments({ userId, readAt: null })
    ]);

    sendSuccess(res, req, {
      notifications: items.map((n) => ({
        id: n._id.toString(),
        type: n.type,
        severity: n.severity,
        title: n.title,
        message: n.message,
        actionUrl: n.actionUrl,
        resourceType: n.resourceType,
        resourceId: n.resourceId,
        readAt: n.readAt,
        createdAt: n.createdAt
      })),
      unreadCount
    });
  } catch (err) {
    next(err);
  }
});

notificationsRouter.patch(
  '/:notificationId/read',
  validate({ params: notificationParamsSchema }),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const updated = await NotificationModel.findOneAndUpdate(
        { _id: req.params.notificationId, userId: req.auth!.userId },
        { $set: { readAt: new Date() } },
        { new: true }
      );
      if (!updated) throw Errors.notFound('Notification not found');

      sendSuccess(res, req, {
        notification: {
          id: updated._id.toString(),
          readAt: updated.readAt
        }
      });
    } catch (err) {
      next(err);
    }
  }
);

notificationsRouter.post('/read-all', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const resUpdate = await NotificationModel.updateMany(
      { userId: req.auth!.userId, readAt: null },
      { $set: { readAt: new Date() } }
    );
    sendSuccess(res, req, { markedReadCount: resUpdate.modifiedCount });
  } catch (err) {
    next(err);
  }
});

notificationsRouter.post('/evaluate', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const userId = req.auth!.userId;
    await evaluateBudgetsForUser(userId);
    await evaluateUpcomingRemindersForUser(userId);
    const unreadCount = await NotificationModel.countDocuments({ userId, readAt: null });
    sendSuccess(res, req, { evaluated: true, unreadCount });
  } catch (err) {
    next(err);
  }
});
