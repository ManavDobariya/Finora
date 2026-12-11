import mongoose from 'mongoose';
import { BudgetModel, BudgetPeriod, IBudget } from '../../models/Budget.model';
import { CategoryModel } from '../../models/Category.model';
import { TransactionModel } from '../../models/Transaction.model';
import { formatIstMonthKey, getIstPeriodRange } from '../../utils/dates';
import { formatInrFromPaise } from '../../utils/money';
import { createNotificationIdempotent } from '../notifications/notifications.service';

export interface BudgetProgressResult {
  budget: {
    id: string;
    categoryId: string;
    categoryName: string;
    categoryColor: string;
    name: string;
    period: BudgetPeriod;
    limitPaise: number;
    currency: 'INR';
    startDate: Date;
    rolloverEnabled: boolean;
    alertThresholdPercent: number;
    archivedAt: Date | null;
  };
  progress: {
    spentPaise: number;
    remainingPaise: number;
    percentUsed: number;
    status: 'on_track' | 'approaching_limit' | 'exceeded';
    periodFrom: string;
    periodTo: string;
  };
}

function resolveBudgetWindow(period: BudgetPeriod): { from: Date; to: Date; fromIsoDate: string; toIsoDate: string } {
  if (period === 'weekly') return getIstPeriodRange('this_week');
  if (period === 'yearly') return getIstPeriodRange('this_year');
  if (period === 'quarterly') return getIstPeriodRange('last_3_months');
  return getIstPeriodRange('this_month');
}

export async function computeBudgetProgress(budget: IBudget): Promise<BudgetProgressResult> {
  const window = resolveBudgetWindow(budget.period);
  const windowStart = budget.startDate > window.from ? budget.startDate : window.from;

  const [category, agg] = await Promise.all([
    CategoryModel.findById(budget.categoryId).lean(),
    TransactionModel.aggregate([
      {
        $match: {
          userId: budget.userId,
          categoryId: budget.categoryId,
          type: 'expense',
          status: 'posted',
          occurredAt: { $gte: windowStart, $lte: window.to }
        }
      },
      {
        $group: {
          _id: null,
          spentPaise: { $sum: '$amountPaise' }
        }
      }
    ])
  ]);

  const spentPaise: number = agg[0]?.spentPaise || 0;
  const remainingPaise = budget.limitPaise - spentPaise;
  const percentUsed =
    budget.limitPaise > 0 ? Math.round((spentPaise / budget.limitPaise) * 100) : 0;

  let status: 'on_track' | 'approaching_limit' | 'exceeded' = 'on_track';
  if (percentUsed >= 100) {
    status = 'exceeded';
  } else if (percentUsed >= budget.alertThresholdPercent) {
    status = 'approaching_limit';
  }

  return {
    budget: {
      id: budget._id.toString(),
      categoryId: budget.categoryId.toString(),
      categoryName: category?.name || 'Category',
      categoryColor: category?.color || '#8065FF',
      name: budget.name || category?.name || 'Budget',
      period: budget.period,
      limitPaise: budget.limitPaise,
      currency: budget.currency,
      startDate: budget.startDate,
      rolloverEnabled: budget.rolloverEnabled,
      alertThresholdPercent: budget.alertThresholdPercent,
      archivedAt: budget.archivedAt
    },
    progress: {
      spentPaise,
      remainingPaise,
      percentUsed,
      status,
      periodFrom: window.fromIsoDate,
      periodTo: window.toIsoDate
    }
  };
}

export async function evaluateBudgetsForUser(
  userId: string,
  categoryId?: string
): Promise<void> {
  const filter: Record<string, unknown> = {
    userId: new mongoose.Types.ObjectId(userId),
    archivedAt: null
  };
  if (categoryId) {
    filter.categoryId = new mongoose.Types.ObjectId(categoryId);
  }

  const budgets = await BudgetModel.find(filter);
  const monthKey = formatIstMonthKey();

  for (const budget of budgets) {
    const result = await computeBudgetProgress(budget);
    const { percentUsed, spentPaise } = result.progress;
    const threshold = budget.alertThresholdPercent || 75;

    if (percentUsed >= 100) {
      await createNotificationIdempotent({
        userId,
        eventKey: `budget:${budget._id.toString()}:${monthKey}:100_percent`,
        type: 'budget_exceeded',
        severity: 'critical',
        title: `Budget exceeded: ${result.budget.categoryName}`,
        message: `You spent ${formatInrFromPaise(spentPaise)} against a ${formatInrFromPaise(
          budget.limitPaise
        )} ${budget.period} limit (${percentUsed}%).`,
        actionUrl: `/app/transactions?categoryId=${result.budget.categoryId}`,
        resourceType: 'budget',
        resourceId: budget._id.toString()
      });
    } else if (percentUsed >= threshold) {
      await createNotificationIdempotent({
        userId,
        eventKey: `budget:${budget._id.toString()}:${monthKey}:${threshold}_percent`,
        type: 'budget_warning',
        severity: 'warning',
        title: `Approaching budget limit: ${result.budget.categoryName}`,
        message: `You reached ${percentUsed}% (${formatInrFromPaise(spentPaise)} of ${formatInrFromPaise(
          budget.limitPaise
        )}) on your ${result.budget.categoryName} budget.`,
        actionUrl: `/app/transactions?categoryId=${result.budget.categoryId}`,
        resourceType: 'budget',
        resourceId: budget._id.toString()
      });
    }
  }
}
