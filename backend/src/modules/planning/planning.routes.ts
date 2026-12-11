import { NextFunction, Request, Response, Router } from 'express';
import { z } from 'zod';
import { requireAuth } from '../../middleware/auth';
import { sendSuccess } from '../../middleware/response';
import { validate } from '../../middleware/validate';
import { BillModel } from '../../models/Bill.model';
import { SavingsGoalModel } from '../../models/SavingsGoal.model';
import { SubscriptionModel } from '../../models/Subscription.model';
import { Errors } from '../../utils/errors';
import { evaluateUpcomingRemindersForUser } from '../notifications/notifications.service';

const idParams = z.object({
  id: z.string().regex(/^[0-9a-fA-F]{24}$/, 'Invalid ID')
});

const createBillSchema = z.object({
  name: z.string().trim().min(1).max(80),
  amountPaise: z.number().int().positive().refine(Number.isSafeInteger),
  dueDate: z.string().datetime().or(z.string().regex(/^\d{4}-\d{2}-\d{2}$/)),
  cadence: z.enum(['one_time', 'monthly', 'quarterly', 'yearly']).default('monthly'),
  reminderDaysBefore: z.number().int().min(0).max(30).default(3)
});

const createSubscriptionSchema = z.object({
  name: z.string().trim().min(1).max(80),
  merchant: z.string().trim().max(80).default(''),
  amountPaise: z.number().int().positive().refine(Number.isSafeInteger),
  cadence: z.enum(['monthly', 'quarterly', 'yearly']).default('monthly'),
  nextRenewalDate: z.string().datetime().or(z.string().regex(/^\d{4}-\d{2}-\d{2}$/)),
  autoRenew: z.boolean().default(true)
});

const createGoalSchema = z.object({
  name: z.string().trim().min(1).max(80),
  targetAmountPaise: z.number().int().positive().refine(Number.isSafeInteger),
  currentSavedPaise: z.number().int().min(0).refine(Number.isSafeInteger).default(0),
  targetDate: z.string().datetime().or(z.string().regex(/^\d{4}-\d{2}-\d{2}$/)).optional()
});

const updateGoalSchema = z.object({
  currentSavedPaise: z.number().int().min(0).refine(Number.isSafeInteger).optional(),
  status: z.enum(['active', 'completed', 'paused']).optional()
});

export const planningRouter = Router();
planningRouter.use(requireAuth);

// Bills
planningRouter.get('/bills', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const bills = await BillModel.find({ userId: req.auth!.userId }).sort({ dueDate: 1 });
    sendSuccess(res, req, {
      bills: bills.map((b) => ({
        id: b._id.toString(),
        name: b.name,
        amountPaise: b.amountPaise,
        currency: b.currency,
        dueDate: b.dueDate,
        cadence: b.cadence,
        status: b.status,
        reminderDaysBefore: b.reminderDaysBefore
      }))
    });
  } catch (err) {
    next(err);
  }
});

planningRouter.post(
  '/bills',
  validate({ body: createBillSchema }),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const bill = await BillModel.create({
        userId: req.auth!.userId,
        name: req.body.name,
        amountPaise: req.body.amountPaise,
        dueDate: new Date(req.body.dueDate),
        cadence: req.body.cadence,
        reminderDaysBefore: req.body.reminderDaysBefore
      });
      await evaluateUpcomingRemindersForUser(req.auth!.userId);
      sendSuccess(res, req, { bill: { id: bill._id.toString(), ...req.body, status: bill.status } }, 201);
    } catch (err) {
      next(err);
    }
  }
);

planningRouter.post(
  '/bills/:id/mark-paid',
  validate({ params: idParams }),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const bill = await BillModel.findOneAndUpdate(
        { _id: req.params.id, userId: req.auth!.userId },
        { $set: { status: 'paid', lastPaidAt: new Date() } },
        { new: true }
      );
      if (!bill) throw Errors.notFound('Bill not found');
      sendSuccess(res, req, { bill: { id: bill._id.toString(), status: bill.status } });
    } catch (err) {
      next(err);
    }
  }
);

// Subscriptions
planningRouter.get('/subscriptions', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const subs = await SubscriptionModel.find({ userId: req.auth!.userId }).sort({
      nextRenewalDate: 1
    });
    sendSuccess(res, req, {
      subscriptions: subs.map((s) => ({
        id: s._id.toString(),
        name: s.name,
        merchant: s.merchant,
        amountPaise: s.amountPaise,
        currency: s.currency,
        cadence: s.cadence,
        nextRenewalDate: s.nextRenewalDate,
        status: s.status,
        autoRenew: s.autoRenew
      }))
    });
  } catch (err) {
    next(err);
  }
});

planningRouter.post(
  '/subscriptions',
  validate({ body: createSubscriptionSchema }),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const sub = await SubscriptionModel.create({
        userId: req.auth!.userId,
        name: req.body.name,
        merchant: req.body.merchant,
        amountPaise: req.body.amountPaise,
        cadence: req.body.cadence,
        nextRenewalDate: new Date(req.body.nextRenewalDate),
        autoRenew: req.body.autoRenew
      });
      await evaluateUpcomingRemindersForUser(req.auth!.userId);
      sendSuccess(
        res,
        req,
        { subscription: { id: sub._id.toString(), ...req.body, status: sub.status } },
        201
      );
    } catch (err) {
      next(err);
    }
  }
);

planningRouter.patch(
  '/subscriptions/:id',
  validate({ params: idParams }),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const sub = await SubscriptionModel.findOne({ _id: req.params.id, userId: req.auth!.userId });
      if (!sub) throw Errors.notFound('Subscription not found');
      if (['active', 'paused', 'cancelled'].includes(req.body.status)) {
        sub.status = req.body.status;
      }
      await sub.save();
      sendSuccess(res, req, { subscription: { id: sub._id.toString(), status: sub.status } });
    } catch (err) {
      next(err);
    }
  }
);

// Savings Goals
planningRouter.get('/savings-goals', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const goals = await SavingsGoalModel.find({ userId: req.auth!.userId }).sort({ createdAt: -1 });
    sendSuccess(res, req, {
      goals: goals.map((g) => ({
        id: g._id.toString(),
        name: g.name,
        targetAmountPaise: g.targetAmountPaise,
        currentSavedPaise: g.currentSavedPaise,
        currency: g.currency,
        targetDate: g.targetDate,
        status: g.status,
        percentComplete: Math.min(100, Math.round((g.currentSavedPaise / g.targetAmountPaise) * 100))
      }))
    });
  } catch (err) {
    next(err);
  }
});

planningRouter.post(
  '/savings-goals',
  validate({ body: createGoalSchema }),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const goal = await SavingsGoalModel.create({
        userId: req.auth!.userId,
        name: req.body.name,
        targetAmountPaise: req.body.targetAmountPaise,
        currentSavedPaise: req.body.currentSavedPaise,
        targetDate: req.body.targetDate ? new Date(req.body.targetDate) : null
      });
      sendSuccess(
        res,
        req,
        {
          goal: {
            id: goal._id.toString(),
            name: goal.name,
            targetAmountPaise: goal.targetAmountPaise,
            currentSavedPaise: goal.currentSavedPaise,
            status: goal.status
          }
        },
        201
      );
    } catch (err) {
      next(err);
    }
  }
);

planningRouter.patch(
  '/savings-goals/:id',
  validate({ params: idParams, body: updateGoalSchema }),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const goal = await SavingsGoalModel.findOne({ _id: req.params.id, userId: req.auth!.userId });
      if (!goal) throw Errors.notFound('Savings goal not found');
      if (req.body.currentSavedPaise !== undefined) {
        goal.currentSavedPaise = req.body.currentSavedPaise;
        if (goal.currentSavedPaise >= goal.targetAmountPaise) {
          goal.status = 'completed';
        }
      }
      if (req.body.status !== undefined) goal.status = req.body.status;
      await goal.save();
      sendSuccess(res, req, {
        goal: {
          id: goal._id.toString(),
          name: goal.name,
          targetAmountPaise: goal.targetAmountPaise,
          currentSavedPaise: goal.currentSavedPaise,
          status: goal.status
        }
      });
    } catch (err) {
      next(err);
    }
  }
);
