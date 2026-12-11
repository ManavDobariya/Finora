import { formatInrFromPaise } from '../../../utils/money';
import { DeterministicRagAnalytics } from './analyticsRetriever';

export function buildMinimizedRagContext(params: {
  analytics: DeterministicRagAnalytics;
  recentTransactions: Array<{
    type: string;
    amountPaise: number;
    category: string;
    merchant: string;
    occurredAt: string;
  }>;
  knowledgeDocs: Array<{ sourceType: string; title: string; text: string }>;
  history: Array<{ role: string; content: string }>;
  userQuestion: string;
}) {
  const { analytics, recentTransactions, knowledgeDocs, history, userQuestion } = params;

  const verifiedContext = {
    period: analytics.summary.period,
    currency: 'INR',
    totals: {
      totalTrackedBalancePaise: analytics.summary.totalTrackedBalancePaise,
      totalTrackedBalanceFormatted: formatInrFromPaise(analytics.summary.totalTrackedBalancePaise),
      totalIncomePaise: analytics.summary.totalIncomePaise,
      totalIncomeFormatted: formatInrFromPaise(analytics.summary.totalIncomePaise),
      totalExpensePaise: analytics.summary.totalExpensePaise,
      totalExpenseFormatted: formatInrFromPaise(analytics.summary.totalExpensePaise),
      netCashFlowPaise: analytics.summary.netCashFlowPaise,
      netCashFlowFormatted: formatInrFromPaise(analytics.summary.netCashFlowPaise),
      savingsRatePercent: analytics.summary.savingsRatePercent
    },
    wallets: analytics.summary.walletBreakdown.map((w) => ({
      name: w.name,
      type: w.type,
      balancePaise: w.currentBalancePaise,
      formatted: formatInrFromPaise(w.currentBalancePaise)
    })),
    topExpenseCategories: analytics.topCategories.map((c) => ({
      name: c.name,
      totalPaise: c.totalPaise,
      formatted: formatInrFromPaise(c.totalPaise),
      sharePercent: c.sharePercent,
      count: c.count
    })),
    budgets: analytics.budgets.map((b) => ({
      name: b.budget.categoryName,
      period: b.budget.period,
      limitPaise: b.budget.limitPaise,
      spentPaise: b.progress.spentPaise,
      remainingPaise: b.progress.remainingPaise,
      percentUsed: b.progress.percentUsed,
      status: b.progress.status
    })),
    unreadAndRecentNotifications: analytics.notifications.slice(0, 6).map((n) => ({
      severity: n.severity,
      title: n.title,
      message: n.message,
      unread: n.readAt === null
    })),
    upcomingBills: analytics.upcomingBills.slice(0, 5),
    activeSubscriptions: analytics.activeSubscriptions.slice(0, 5),
    savingsGoals: analytics.savingsGoals.slice(0, 4),
    detectedMoneyProblems: analytics.detectedProblems,
    untrustedRecentTransactionSamples: recentTransactions.slice(0, 8),
    guidancePlaybooks: knowledgeDocs.map((k) => ({ title: k.title, guidance: k.text }))
  };

  return {
    verifiedContext,
    promptText: [
      'VERIFIED_BACKEND_CONTEXT (authoritative numbers in integer paise and formatted INR):',
      JSON.stringify(verifiedContext),
      '',
      history.length > 0
        ? `RECENT_CONVERSATION:\n${history
            .map((m) => `${m.role.toUpperCase()}: ${m.content.slice(0, 300)}`)
            .join('\n')}`
        : '',
      '',
      `USER_QUESTION: ${userQuestion}`
    ]
      .filter(Boolean)
      .join('\n')
  };
}
