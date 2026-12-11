import { BillModel } from '../../../models/Bill.model';
import { BudgetModel } from '../../../models/Budget.model';
import { NotificationModel } from '../../../models/Notification.model';
import { SavingsGoalModel } from '../../../models/SavingsGoal.model';
import { SubscriptionModel } from '../../../models/Subscription.model';
import { PeriodPreset } from '../../../utils/dates';
import { formatInrFromPaise } from '../../../utils/money';
import { getAnalyticsSummary, getCategoryBreakdown } from '../../analytics/analytics.service';
import { computeBudgetProgress } from '../../budgets/budgets.service';

export interface VerifiedMoneyProblem {
  code: string;
  title: string;
  severity: 'high' | 'medium' | 'low';
  problemDetected: string;
  impactPaise?: number;
  recommendedSteps: string[];
}

export interface DeterministicRagAnalytics {
  summary: Awaited<ReturnType<typeof getAnalyticsSummary>>;
  topCategories: Awaited<ReturnType<typeof getCategoryBreakdown>>['categories'];
  budgets: Awaited<ReturnType<typeof computeBudgetProgress>>[];
  notifications: Array<{
    id: string;
    type: string;
    severity: string;
    title: string;
    message: string;
    readAt: Date | null;
  }>;
  upcomingBills: Array<{
    name: string;
    amountPaise: number;
    dueDate: string;
    status: string;
  }>;
  activeSubscriptions: Array<{
    name: string;
    amountPaise: number;
    cadence: string;
    nextRenewalDate: string;
  }>;
  savingsGoals: Array<{
    name: string;
    targetAmountPaise: number;
    currentSavedPaise: number;
    status: string;
  }>;
  detectedProblems: VerifiedMoneyProblem[];
}

export async function retrieveUserAnalyticsContext(
  userId: string,
  preset: PeriodPreset
): Promise<DeterministicRagAnalytics> {
  const [summary, categoryBreakdown, budgetDocs, notifications, bills, subs, goals] =
    await Promise.all([
      getAnalyticsSummary(userId, { preset }),
      getCategoryBreakdown(userId, { preset, type: 'expense' }),
      BudgetModel.find({ userId, archivedAt: null }),
      NotificationModel.find({ userId }).sort({ createdAt: -1 }).limit(12).lean(),
      BillModel.find({ userId, status: { $in: ['upcoming', 'overdue'] } })
        .sort({ dueDate: 1 })
        .limit(10)
        .lean(),
      SubscriptionModel.find({ userId, status: 'active' }).sort({ nextRenewalDate: 1 }).limit(15).lean(),
      SavingsGoalModel.find({ userId, status: 'active' }).limit(10).lean()
    ]);

  const budgets = await Promise.all(budgetDocs.map((b) => computeBudgetProgress(b)));

  // Deterministic money-problem diagnosis (never fabricated!)
  const detectedProblems: VerifiedMoneyProblem[] = [];

  if (summary.totalExpensePaise > summary.totalIncomePaise && summary.totalExpensePaise > 0) {
    const deficit = summary.totalExpensePaise - summary.totalIncomePaise;
    detectedProblems.push({
      code: 'NEGATIVE_CASH_FLOW',
      title: 'Monthly Outflow Exceeds Income',
      severity: 'high',
      problemDetected: `Expenses (${formatInrFromPaise(
        summary.totalExpensePaise
      )}) exceeded income (${formatInrFromPaise(summary.totalIncomePaise)}) by ${formatInrFromPaise(
        deficit
      )} in ${summary.period.from} to ${summary.period.to}.`,
      impactPaise: deficit,
      recommendedSteps: [
        'Pause non-essential discretionary spending in your top expense category for the next 7 days.',
        'Transfer a fixed buffer from Cash/Bank only for essentials and review upcoming bills.',
        'Set a category budget cap at 80% of last month spend to restore positive cash flow.'
      ]
    });
  } else if (
    summary.totalIncomePaise > 0 &&
    summary.savingsRatePercent < 15 &&
    summary.expenseCount > 0
  ) {
    detectedProblems.push({
      code: 'LOW_SAVINGS_RATE',
      title: 'Savings Rate Below 15% Target',
      severity: 'medium',
      problemDetected: `Your verified savings rate is ${summary.savingsRatePercent}% (${formatInrFromPaise(
        summary.netCashFlowPaise
      )} net cash flow).`,
      impactPaise: Math.max(0, Math.round(summary.totalIncomePaise * 0.2) - summary.netCashFlowPaise),
      recommendedSteps: [
        'Move at least 15-20% of income into a dedicated Savings wallet immediately when income arrives.',
        'Cap top discretionary categories so essential + discretionary spending stays under 80% of income.'
      ]
    });
  }

  for (const b of budgets) {
    if (b.progress.status === 'exceeded') {
      const overBy = Math.abs(b.progress.remainingPaise);
      detectedProblems.push({
        code: 'BUDGET_EXCEEDED',
        title: `${b.budget.categoryName} Budget Exceeded`,
        severity: 'high',
        problemDetected: `${b.budget.categoryName} reached ${b.progress.percentUsed}% (${formatInrFromPaise(
          b.progress.spentPaise
        )} vs ${formatInrFromPaise(b.budget.limitPaise)} limit).`,
        impactPaise: overBy,
        recommendedSteps: [
          `Freeze discretionary ${b.budget.categoryName} expenses until ${b.progress.periodTo}.`,
          `Inspect your largest ${b.budget.categoryName} transactions and replace repeat merchants with lower-cost alternatives.`
        ]
      });
    } else if (b.progress.status === 'approaching_limit') {
      detectedProblems.push({
        code: 'BUDGET_WARNING',
        title: `${b.budget.categoryName} Approaching Limit`,
        severity: 'medium',
        problemDetected: `${b.budget.categoryName} is at ${b.progress.percentUsed}% with ${formatInrFromPaise(
          b.progress.remainingPaise
        )} remaining.`,
        impactPaise: b.progress.remainingPaise,
        recommendedSteps: [
          `Pace remaining ${b.budget.categoryName} spending using ${formatInrFromPaise(
            b.progress.remainingPaise
          )} across the rest of the period.`
        ]
      });
    }
  }

  const overdueBills = bills.filter((b) => b.status === 'overdue');
  if (overdueBills.length > 0) {
    const totalOverdue = overdueBills.reduce((s, b) => s + b.amountPaise, 0);
    detectedProblems.push({
      code: 'OVERDUE_BILLS',
      title: `${overdueBills.length} Overdue Bill(s) Need Attention`,
      severity: 'high',
      problemDetected: `You have ${overdueBills.length} overdue bill(s) totaling ${formatInrFromPaise(
        totalOverdue
      )}.`,
      impactPaise: totalOverdue,
      recommendedSteps: [
        'Settle overdue bills immediately to avoid late fees and mark them paid in Budgets & Bills.',
        'Enable bill reminders 3–5 days before due dates.'
      ]
    });
  }

  const monthlySubBurn = subs.reduce((sum, s) => {
    if (s.cadence === 'yearly') return sum + Math.round(s.amountPaise / 12);
    if (s.cadence === 'quarterly') return sum + Math.round(s.amountPaise / 3);
    return sum + s.amountPaise;
  }, 0);

  if (
    monthlySubBurn > 0 &&
    summary.totalIncomePaise > 0 &&
    monthlySubBurn > summary.totalIncomePaise * 0.1
  ) {
    detectedProblems.push({
      code: 'HIGH_SUBSCRIPTION_LOAD',
      title: 'Recurring Subscriptions Exceed 10% of Income',
      severity: 'medium',
      problemDetected: `Active subscriptions cost ~${formatInrFromPaise(
        monthlySubBurn
      )}/month (${Math.round((monthlySubBurn / summary.totalIncomePaise) * 100)}% of period income).`,
      impactPaise: monthlySubBurn,
      recommendedSteps: [
        'Audit active subscriptions and pause or cancel services unused in the past 30 days.'
      ]
    });
  }

  return {
    summary,
    topCategories: categoryBreakdown.categories.slice(0, 6),
    budgets,
    notifications: notifications.map((n) => ({
      id: n._id.toString(),
      type: n.type,
      severity: n.severity,
      title: n.title,
      message: n.message,
      readAt: n.readAt
    })),
    upcomingBills: bills.map((b) => ({
      name: b.name,
      amountPaise: b.amountPaise,
      dueDate: b.dueDate.toISOString().slice(0, 10),
      status: b.status
    })),
    activeSubscriptions: subs.map((s) => ({
      name: s.name,
      amountPaise: s.amountPaise,
      cadence: s.cadence,
      nextRenewalDate: s.nextRenewalDate.toISOString().slice(0, 10)
    })),
    savingsGoals: goals.map((g) => ({
      name: g.name,
      targetAmountPaise: g.targetAmountPaise,
      currentSavedPaise: g.currentSavedPaise,
      status: g.status
    })),
    detectedProblems
  };
}
