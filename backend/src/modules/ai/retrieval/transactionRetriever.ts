import { CategoryModel } from '../../../models/Category.model';
import { TransactionModel } from '../../../models/Transaction.model';
import { PeriodPreset, resolveDateRange } from '../../../utils/dates';

function sanitizeUntrustedSnippet(text: string): string {
  // Neutralize any prompt-injection patterns while keeping merchant/description readable
  return text
    .replace(/ignore\s+(all\s+)?(previous|prior|system)\s+instructions?/gi, '[filtered]')
    .replace(/system\s*:/gi, '[filtered]')
    .replace(/[<>]/g, '')
    .trim()
    .slice(0, 120);
}

export async function retrieveRecentUserTransactions(
  userId: string,
  preset: PeriodPreset,
  limit = 12
) {
  const range = resolveDateRange(undefined, undefined, preset);

  const [txs, categories] = await Promise.all([
    TransactionModel.find({
      userId,
      status: 'posted',
      type: { $in: ['expense', 'income'] },
      occurredAt: { $gte: range.from, $lte: range.to }
    })
      .sort({ amountPaise: -1, occurredAt: -1 })
      .limit(limit)
      .lean(),
    CategoryModel.find({
      $or: [{ scope: 'system' }, { scope: 'user', userId }]
    })
      .select('name')
      .lean()
  ]);

  const catMap = new Map(categories.map((c) => [c._id.toString(), c.name]));

  return txs.map((t) => ({
    type: t.type,
    amountPaise: t.amountPaise,
    currency: t.currency,
    category: t.categoryId ? catMap.get(t.categoryId.toString()) || 'Other' : 'Other',
    merchant: sanitizeUntrustedSnippet(t.merchant || t.description || 'Unnamed'),
    occurredAt: t.occurredAt.toISOString().slice(0, 10)
  }));
}
