import { env } from '../../config/env';
import { IAiStructuredPayload } from '../../models/AiMessage.model';
import { UserModel } from '../../models/User.model';
import { formatIstMonthKey, PeriodPreset } from '../../utils/dates';
import { Errors } from '../../utils/errors';
import { logger } from '../../utils/logger';
import { formatInrFromPaise } from '../../utils/money';
import { FINANCE_ASSISTANT_SYSTEM_PROMPT } from './prompts/financeAssistant.system';
import { callGeminiWithRetry } from './providers/gemini.provider';
import {
  findOrCreateConversation,
  getBoundedHistory,
  saveChatExchange
} from './repositories/conversation.repository';
import {
  DeterministicRagAnalytics,
  retrieveUserAnalyticsContext
} from './retrieval/analyticsRetriever';
import { buildMinimizedRagContext } from './retrieval/contextBuilder';
import { retrieveRecentUserTransactions } from './retrieval/transactionRetriever';
import { retrieveRelevantKnowledge } from './retrieval/vectorRetriever';
import { validateAndGroundAiOutput } from './safety/outputValidator';

function detectPeriodFromQuestion(question: string, explicitPreset?: PeriodPreset): PeriodPreset {
  if (explicitPreset) return explicitPreset;
  const q = question.toLowerCase();
  if (q.includes('last month') || q.includes('previous month')) return 'last_month';
  if (q.includes('this week') || q.includes('past week') || q.includes('7 days')) return 'this_week';
  if (q.includes('3 months') || q.includes('quarter')) return 'last_3_months';
  if (q.includes('this year') || q.includes('annual')) return 'this_year';
  return 'this_month';
}

export function buildDeterministicFallbackPayload(
  analytics: DeterministicRagAnalytics,
  knowledgeDocs: Array<{ title: string; text: string }>
): IAiStructuredPayload {
  const { summary, topCategories, detectedProblems, notifications, upcomingBills } = analytics;
  const hasActivity = summary.incomeCount > 0 || summary.expenseCount > 0;

  const facts: IAiStructuredPayload['facts'] = [
    { label: 'Tracked Wallet Balance', amountPaise: summary.totalTrackedBalancePaise, currency: 'INR' },
    { label: 'Period Income', amountPaise: summary.totalIncomePaise, currency: 'INR' },
    { label: 'Period Expenses', amountPaise: summary.totalExpensePaise, currency: 'INR' },
    { label: 'Net Cash Flow', amountPaise: summary.netCashFlowPaise, currency: 'INR' }
  ];

  for (const cat of topCategories.slice(0, 3)) {
    facts.push({ label: `Category: ${cat.name}`, amountPaise: cat.totalPaise, currency: 'INR' });
  }

  let answer: string;
  if (!hasActivity && summary.totalTrackedBalancePaise === 0) {
    answer = `No transactions or wallet balances are recorded yet for ${summary.period.from} to ${summary.period.to}. Add a wallet and record your first expense or income so FINORA can compute verified insights. (Informational summary only, not financial advice.)`;
  } else if (!hasActivity) {
    answer = `Your combined tracked wallet balance is ${formatInrFromPaise(
      summary.totalTrackedBalancePaise
    )}, with no posted income or expense transactions between ${summary.period.from} and ${summary.period.to}. (Informational summary only, not financial advice.)`;
  } else {
    const topCat = topCategories[0];
    answer = `For ${summary.period.from} to ${summary.period.to}, your verified income is ${formatInrFromPaise(
      summary.totalIncomePaise
    )}, expenses are ${formatInrFromPaise(
      summary.totalExpensePaise
    )}, and net cash flow is ${formatInrFromPaise(summary.netCashFlowPaise)}${
      topCat
        ? `. Your highest spending category was ${topCat.name} at ${formatInrFromPaise(
            topCat.totalPaise
          )} (${topCat.sharePercent}% of expenses).`
        : '.'
    } Informational summary only, not professional financial advice.`;
  }

  const personalizedInstructions: string[] = [];
  if (topCategories[0]) {
    personalizedInstructions.push(
      `Review your top category (${topCategories[0].name}: ${formatInrFromPaise(
        topCategories[0].totalPaise
      )}) and set a monthly budget threshold alert at 75%.`
    );
  }
  if (upcomingBills.length > 0) {
    personalizedInstructions.push(
      `Prepare ${formatInrFromPaise(
        upcomingBills.reduce((s, b) => s + b.amountPaise, 0)
      )} for ${upcomingBills.length} upcoming/overdue bill(s).`
    );
  }
  for (const doc of knowledgeDocs.slice(0, 2)) {
    personalizedInstructions.push(`${doc.title}: ${doc.text}`);
  }

  return {
    answer,
    period: summary.period,
    facts,
    personalizedInstructions: personalizedInstructions.slice(0, 5),
    moneySolutions: detectedProblems.map((p) => ({
      title: p.title,
      problemDetected: p.problemDetected,
      steps: p.recommendedSteps,
      estimatedMonthlyImpactPaise: p.impactPaise,
      priority: p.severity
    })),
    notificationHighlights: notifications.slice(0, 4).map((n) => ({
      title: n.title,
      severity: (['info', 'warning', 'critical', 'success'].includes(n.severity)
        ? n.severity
        : 'info') as 'info' | 'warning' | 'critical' | 'success',
      message: n.message
    })),
    limitations: !hasActivity
      ? [`No posted transactions found for ${summary.period.from} to ${summary.period.to}.`]
      : []
  };
}

async function enforceAndIncrementUserQuota(userId: string): Promise<void> {
  const todayIst = `${formatIstMonthKey()}-${String(
    new Date(Date.now() + 5.5 * 60 * 60 * 1000).getUTCDate()
  ).padStart(2, '0')}`;

  const user = await UserModel.findById(userId).select('aiQuotaUsedDate aiQuotaUsedCount');
  if (!user) throw Errors.notFound('User not found');

  if (user.aiQuotaUsedDate !== todayIst) {
    user.aiQuotaUsedDate = todayIst;
    user.aiQuotaUsedCount = 1;
    await user.save();
    return;
  }

  if (user.aiQuotaUsedCount >= env.AI_DAILY_USER_QUOTA) {
    throw Errors.rateLimited(
      `Daily AI assistant quota (${env.AI_DAILY_USER_QUOTA} requests) reached. Please try again tomorrow.`
    );
  }

  user.aiQuotaUsedCount += 1;
  await user.save();
}

export async function processAiChat(
  userId: string,
  input: { message: string; conversationId?: string; preset?: PeriodPreset }
) {
  await enforceAndIncrementUserQuota(userId);

  const periodPreset = detectPeriodFromQuestion(input.message, input.preset);
  const conversation = await findOrCreateConversation(userId, input.conversationId, input.message);

  // User-scoped deterministic + semantic retrieval
  const [analytics, recentTransactions, history] = await Promise.all([
    retrieveUserAnalyticsContext(userId, periodPreset),
    retrieveRecentUserTransactions(userId, periodPreset, 10),
    getBoundedHistory(userId, conversation._id.toString(), 6)
  ]);

  const knowledgeDocs = await retrieveRelevantKnowledge(
    userId,
    input.message,
    analytics.detectedProblems.map((p) => p.code),
    3
  );

  const context = buildMinimizedRagContext({
    analytics,
    recentTransactions,
    knowledgeDocs,
    history,
    userQuestion: input.message
  });

  let payload: IAiStructuredPayload | null = null;
  let modelName = 'deterministic-fallback';
  let latencyMs = 0;
  let tokenUsage: { inputTokens: number; outputTokens: number; totalTokens: number } | null = null;

  if (env.GEMINI_API_KEY && env.NODE_ENV !== 'test') {
    try {
      const geminiRes = await callGeminiWithRetry({
        systemInstruction: FINANCE_ASSISTANT_SYSTEM_PROMPT,
        userPrompt: context.promptText
      });
      modelName = geminiRes.modelName;
      latencyMs = geminiRes.latencyMs;
      tokenUsage = geminiRes.tokenUsage;
      payload = validateAndGroundAiOutput(geminiRes.rawText, analytics);
      if (!payload) {
        logger.warn('Gemini output failed schema/grounding validation; using verified fallback');
      }
    } catch (err) {
      logger.warn('Gemini unavailable; using deterministic verified fallback', {
        reason: err instanceof Error ? err.message : 'unknown'
      });
    }
  }

  if (!payload) {
    payload = buildDeterministicFallbackPayload(analytics, knowledgeDocs);
  }

  const saved = await saveChatExchange({
    userId,
    conversationId: conversation._id.toString(),
    userMessage: input.message,
    assistantPayload: payload,
    modelName,
    latencyMs,
    tokenUsage
  });

  return {
    conversation: {
      id: conversation._id.toString(),
      title: conversation.title
    },
    messageId: saved.assistantMsg._id.toString(),
    modelUsed: modelName,
    response: payload
  };
}

export async function getProactiveRagInsights(userId: string, preset: PeriodPreset = 'this_month') {
  const analytics = await retrieveUserAnalyticsContext(userId, preset);
  const knowledgeDocs = await retrieveRelevantKnowledge(
    userId,
    'money solutions overspending budget alerts savings',
    analytics.detectedProblems.map((p) => p.code),
    3
  );
  const payload = buildDeterministicFallbackPayload(analytics, knowledgeDocs);
  return {
    period: payload.period,
    detectedProblems: analytics.detectedProblems,
    personalizedInstructions: payload.personalizedInstructions,
    notificationHighlights: payload.notificationHighlights,
    facts: payload.facts
  };
}
