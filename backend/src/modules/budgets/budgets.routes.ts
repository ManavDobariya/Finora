import { NextFunction, Request, Response, Router } from 'express';
import { z } from 'zod';
import { requireAuth } from '../../middleware/auth';
import { sendSuccess } from '../../middleware/response';
import { validate } from '../../middleware/validate';
import { BudgetModel } from '../../models/Budget.model';
import { CategoryModel } from '../../models/Category.model';
import { Errors } from '../../utils/errors';
import { computeBudgetProgress, evaluateBudgetsForUser } from './budgets.service';

const budgetIdParamsSchema = z.object({
  budgetId: z.string().regex(/^[0-9a-fA-F]{24}$/, 'Invalid budgetId')
});

const createBudgetSchema = z.object({
  categoryId: z.string().regex(/^[0-9a-fA-F]{24}$/, 'Invalid categoryId'),
  name: z.string().trim().max(80).optional(),
  period: z.enum(['weekly', 'monthly', 'quarterly', 'yearly']).default('monthly'),
  limitPaise: z.number().int().positive().refine(Number.isSafeInteger),
  startDate: z.string().datetime().or(z.string().regex(/^\d{4}-\d{2}-\d{2}$/)).optional(),
  rolloverEnabled: z.boolean().default(false),
  alertThresholdPercent: z.number().int().min(50).max(100).default(75)
});

const updateBudgetSchema = z.object({
  name: z.string().trim().max(80).optional(),
  period: z.enum(['weekly', 'monthly', 'quarterly', 'yearly']).optional(),
  limitPaise: z.number().int().positive().refine(Number.isSafeInteger).optional(),
  rolloverEnabled: z.boolean().optional(),
  alertThresholdPercent: z.number().int().min(50).max(100).optional()
});

export const budgetsRouter = Router();
budgetsRouter.use(requireAuth);

budgetsRouter.get('/', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const includeArchived = req.query.includeArchived === 'true';
    const filter: Record<string, unknown> = { userId: req.auth!.userId };
    if (!includeArchived) filter.archivedAt = null;

    const budgets = await BudgetModel.find(filter).sort({ createdAt: -1 });
    const items = await Promise.all(budgets.map((b) => computeBudgetProgress(b)));
    sendSuccess(res, req, { budgets: items });
  } catch (err) {
    next(err);
  }
});

budgetsRouter.post(
  '/',
  validate({ body: createBudgetSchema }),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const cat = await CategoryModel.findOne({
        _id: req.body.categoryId,
        isArchived: false,
        $or: [{ scope: 'system' }, { scope: 'user', userId: req.auth!.userId }]
      });
      if (!cat || cat.type !== 'expense') {
        throw Errors.semantic('Budget category must be an active expense category');
      }

      const budget = await BudgetModel.create({
        userId: req.auth!.userId,
        categoryId: cat._id,
        name: req.body.name || cat.name,
        period: req.body.period,
        limitPaise: req.body.limitPaise,
        currency: 'INR',
        startDate: req.body.startDate ? new Date(req.body.startDate) : new Date(new Date().setDate(1)),
        rolloverEnabled: req.body.rolloverEnabled,
        alertThresholdPercent: req.body.alertThresholdPercent
      });

      await evaluateBudgetsForUser(req.auth!.userId, cat._id.toString());
      const progress = await computeBudgetProgress(budget);
      sendSuccess(res, req, progress, 201);
    } catch (err) {
      next(err);
    }
  }
);

budgetsRouter.patch(
  '/:budgetId',
  validate({ params: budgetIdParamsSchema, body: updateBudgetSchema }),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const budget = await BudgetModel.findOne({
        _id: req.params.budgetId,
        userId: req.auth!.userId
      });
      if (!budget) throw Errors.notFound('Budget not found');

      if (req.body.name !== undefined) budget.name = req.body.name;
      if (req.body.period !== undefined) budget.period = req.body.period;
      if (req.body.limitPaise !== undefined) budget.limitPaise = req.body.limitPaise;
      if (req.body.rolloverEnabled !== undefined) budget.rolloverEnabled = req.body.rolloverEnabled;
      if (req.body.alertThresholdPercent !== undefined) {
        budget.alertThresholdPercent = req.body.alertThresholdPercent;
      }
      await budget.save();

      await evaluateBudgetsForUser(req.auth!.userId, budget.categoryId.toString());
      const progress = await computeBudgetProgress(budget);
      sendSuccess(res, req, progress);
    } catch (err) {
      next(err);
    }
  }
);

budgetsRouter.post(
  '/:budgetId/archive',
  validate({ params: budgetIdParamsSchema }),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const budget = await BudgetModel.findOne({
        _id: req.params.budgetId,
        userId: req.auth!.userId
      });
      if (!budget) throw Errors.notFound('Budget not found');

      budget.archivedAt = budget.archivedAt ? null : new Date();
      await budget.save();
      const progress = await computeBudgetProgress(budget);
      sendSuccess(res, req, progress);
    } catch (err) {
      next(err);
    }
  }
);

budgetsRouter.get(
  '/:budgetId/progress',
  validate({ params: budgetIdParamsSchema }),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const budget = await BudgetModel.findOne({
        _id: req.params.budgetId,
        userId: req.auth!.userId
      });
      if (!budget) throw Errors.notFound('Budget not found');
      const result = await computeBudgetProgress(budget);
      sendSuccess(res, req, result);
    } catch (err) {
      next(err);
    }
  }
);
