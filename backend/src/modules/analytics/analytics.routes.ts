import { NextFunction, Request, Response, Router } from 'express';
import { z } from 'zod';
import { requireAuth } from '../../middleware/auth';
import { sendSuccess } from '../../middleware/response';
import { validate } from '../../middleware/validate';
import {
  getAnalyticsSummary,
  getCashFlowSeries,
  getCategoryBreakdown
} from './analytics.service';

const analyticsQuerySchema = z.object({
  preset: z
    .enum(['this_month', 'last_month', 'last_3_months', 'this_week', 'this_year'])
    .optional(),
  from: z.string().optional(),
  to: z.string().optional(),
  walletId: z.string().regex(/^[0-9a-fA-F]{24}$/).optional(),
  type: z.enum(['expense', 'income']).optional(),
  granularity: z.enum(['day', 'month']).optional()
});

export const analyticsRouter = Router();
analyticsRouter.use(requireAuth);

analyticsRouter.get(
  '/summary',
  validate({ query: analyticsQuerySchema }),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const q = req.query as z.infer<typeof analyticsQuerySchema>;
      const data = await getAnalyticsSummary(req.auth!.userId, q);
      sendSuccess(res, req, data);
    } catch (err) {
      next(err);
    }
  }
);

analyticsRouter.get(
  '/categories',
  validate({ query: analyticsQuerySchema }),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const q = req.query as z.infer<typeof analyticsQuerySchema>;
      const data = await getCategoryBreakdown(req.auth!.userId, q);
      sendSuccess(res, req, data);
    } catch (err) {
      next(err);
    }
  }
);

analyticsRouter.get(
  '/cash-flow',
  validate({ query: analyticsQuerySchema }),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const q = req.query as z.infer<typeof analyticsQuerySchema>;
      const data = await getCashFlowSeries(req.auth!.userId, q);
      sendSuccess(res, req, data);
    } catch (err) {
      next(err);
    }
  }
);
