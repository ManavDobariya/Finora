import { z } from 'zod';
import { IAiStructuredPayload } from '../../../models/AiMessage.model';
import { DeterministicRagAnalytics } from '../retrieval/analyticsRetriever';

const structuredOutputSchema = z.object({
  answer: z.string().min(1).max(4000),
  period: z.object({
    from: z.string(),
    to: z.string(),
    timezone: z.literal('Asia/Kolkata').default('Asia/Kolkata')
  }),
  facts: z
    .array(
      z.object({
        label: z.string().min(1).max(120),
        amountPaise: z.number().int().refine(Number.isSafeInteger),
        currency: z.literal('INR').default('INR')
      })
    )
    .default([]),
  personalizedInstructions: z.array(z.string().max(400)).default([]),
  moneySolutions: z
    .array(
      z.object({
        title: z.string().max(140),
        problemDetected: z.string().max(400),
        steps: z.array(z.string().max(300)).min(1).max(5),
        estimatedMonthlyImpactPaise: z.number().int().nonnegative().optional(),
        priority: z.enum(['high', 'medium', 'low']).default('medium')
      })
    )
    .default([]),
  notificationHighlights: z
    .array(
      z.object({
        title: z.string().max(140),
        severity: z.enum(['info', 'warning', 'critical', 'success']).default('info'),
        message: z.string().max(400)
      })
    )
    .default([]),
  limitations: z.array(z.string().max(300)).default([])
});

function collectVerifiedPaiseSet(analytics: DeterministicRagAnalytics): Set<number> {
  const valid = new Set<number>([
    0,
    analytics.summary.totalTrackedBalancePaise,
    analytics.summary.totalIncomePaise,
    analytics.summary.totalExpensePaise,
    analytics.summary.netCashFlowPaise
  ]);
  for (const w of analytics.summary.walletBreakdown) valid.add(w.currentBalancePaise);
  for (const c of analytics.topCategories) valid.add(c.totalPaise);
  for (const b of analytics.budgets) {
    valid.add(b.budget.limitPaise);
    valid.add(b.progress.spentPaise);
    valid.add(b.progress.remainingPaise);
  }
  for (const bill of analytics.upcomingBills) valid.add(bill.amountPaise);
  for (const sub of analytics.activeSubscriptions) valid.add(sub.amountPaise);
  for (const p of analytics.detectedProblems) {
    if (typeof p.impactPaise === 'number') valid.add(p.impactPaise);
  }
  return valid;
}

export function validateAndGroundAiOutput(
  rawText: string,
  analytics: DeterministicRagAnalytics
): IAiStructuredPayload | null {
  try {
    const cleaned = rawText
      .replace(/^```json\s*/i, '')
      .replace(/```\s*$/i, '')
      .trim();
    const jsonMatch = cleaned.match(/\{[\s\S]*\}/);
    if (!jsonMatch) return null;

    const parsedJson = JSON.parse(jsonMatch[0]);
    const validated = structuredOutputSchema.safeParse(parsedJson);
    if (!validated.success) return null;

    const verifiedNumbers = collectVerifiedPaiseSet(analytics);

    // Filter out any fact whose amountPaise does not match a verified backend value
    const groundedFacts = validated.data.facts.filter((f) => verifiedNumbers.has(f.amountPaise));

    const limitations = [...validated.data.limitations];
    if (
      analytics.summary.expenseCount === 0 &&
      analytics.summary.incomeCount === 0 &&
      limitations.length === 0
    ) {
      limitations.push(
        `No posted income or expense transactions found between ${analytics.summary.period.from} and ${analytics.summary.period.to}.`
      );
    }

    return {
      answer: validated.data.answer,
      period: {
        from: analytics.summary.period.from,
        to: analytics.summary.period.to,
        timezone: 'Asia/Kolkata'
      },
      facts: groundedFacts,
      personalizedInstructions: validated.data.personalizedInstructions,
      moneySolutions: validated.data.moneySolutions,
      notificationHighlights: validated.data.notificationHighlights,
      limitations
    };
  } catch {
    return null;
  }
}
