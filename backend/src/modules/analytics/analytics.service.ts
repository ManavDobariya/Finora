import mongoose from 'mongoose';
import { CategoryModel } from '../../models/Category.model';
import { TransactionModel } from '../../models/Transaction.model';
import { WalletModel } from '../../models/Wallet.model';
import { PeriodPreset, resolveDateRange } from '../../utils/dates';

export async function getAnalyticsSummary(
  userId: string,
  options: { preset?: PeriodPreset; from?: string; to?: string; walletId?: string }
) {
  const range = resolveDateRange(options.from, options.to, options.preset || 'this_month');
  const uid = new mongoose.Types.ObjectId(userId);

  const match: Record<string, unknown> = {
    userId: uid,
    status: 'posted',
    type: { $in: ['income', 'expense'] },
    occurredAt: { $gte: range.from, $lte: range.to }
  };
  if (options.walletId) {
    match.walletId = new mongoose.Types.ObjectId(options.walletId);
  }

  const [totalsAgg, wallets] = await Promise.all([
    TransactionModel.aggregate([
      { $match: match },
      {
        $group: {
          _id: '$type',
          totalPaise: { $sum: '$amountPaise' },
          count: { $sum: 1 }
        }
      }
    ]),
    WalletModel.find({ userId: uid, archivedAt: null }).select('name type currentBalancePaise').lean()
  ]);

  let totalIncomePaise = 0;
  let totalExpensePaise = 0;
  let incomeCount = 0;
  let expenseCount = 0;

  for (const row of totalsAgg) {
    if (row._id === 'income') {
      totalIncomePaise = row.totalPaise;
      incomeCount = row.count;
    } else if (row._id === 'expense') {
      totalExpensePaise = row.totalPaise;
      expenseCount = row.count;
    }
  }

  const netCashFlowPaise = totalIncomePaise - totalExpensePaise;
  const savingsRatePercent =
    totalIncomePaise > 0
      ? Math.round(((totalIncomePaise - totalExpensePaise) / totalIncomePaise) * 1000) / 10
      : 0;

  const totalTrackedBalancePaise = wallets.reduce((sum, w) => sum + w.currentBalancePaise, 0);

  return {
    period: {
      from: range.fromIsoDate,
      to: range.toIsoDate,
      timezone: range.timezone
    },
    currency: 'INR' as const,
    totalIncomePaise,
    totalExpensePaise,
    netCashFlowPaise,
    savingsRatePercent,
    incomeCount,
    expenseCount,
    totalTrackedBalancePaise,
    bankVerified: false,
    walletBreakdown: wallets.map((w) => ({
      walletId: w._id.toString(),
      name: w.name,
      type: w.type,
      currentBalancePaise: w.currentBalancePaise
    }))
  };
}

export async function getCategoryBreakdown(
  userId: string,
  options: {
    preset?: PeriodPreset;
    from?: string;
    to?: string;
    type?: 'expense' | 'income';
    walletId?: string;
  }
) {
  const range = resolveDateRange(options.from, options.to, options.preset || 'this_month');
  const uid = new mongoose.Types.ObjectId(userId);
  const txType = options.type || 'expense';

  const match: Record<string, unknown> = {
    userId: uid,
    status: 'posted',
    type: txType,
    occurredAt: { $gte: range.from, $lte: range.to }
  };
  if (options.walletId) {
    match.walletId = new mongoose.Types.ObjectId(options.walletId);
  }

  const [agg, categories] = await Promise.all([
    TransactionModel.aggregate([
      { $match: match },
      {
        $group: {
          _id: '$categoryId',
          totalPaise: { $sum: '$amountPaise' },
          count: { $sum: 1 }
        }
      },
      { $sort: { totalPaise: -1 } }
    ]),
    CategoryModel.find({
      $or: [{ scope: 'system' }, { scope: 'user', userId: uid }]
    }).lean()
  ]);

  const catMap = new Map(categories.map((c) => [c._id.toString(), c]));
  const grandTotalPaise = agg.reduce((sum, r) => sum + r.totalPaise, 0);

  return {
    period: {
      from: range.fromIsoDate,
      to: range.toIsoDate,
      timezone: range.timezone
    },
    type: txType,
    currency: 'INR' as const,
    grandTotalPaise,
    categories: agg.map((row) => {
      const catId = row._id ? row._id.toString() : 'uncategorized';
      const cat = row._id ? catMap.get(catId) : undefined;
      const sharePercent =
        grandTotalPaise > 0 ? Math.round((row.totalPaise / grandTotalPaise) * 1000) / 10 : 0;
      return {
        categoryId: catId,
        name: cat?.name || 'Uncategorized',
        color: cat?.color || '#71809B',
        icon: cat?.icon || 'tag',
        totalPaise: row.totalPaise,
        count: row.count,
        sharePercent
      };
    })
  };
}

export async function getCashFlowSeries(
  userId: string,
  options: {
    preset?: PeriodPreset;
    from?: string;
    to?: string;
    granularity?: 'day' | 'month';
    walletId?: string;
  }
) {
  const range = resolveDateRange(options.from, options.to, options.preset || 'this_month');
  const uid = new mongoose.Types.ObjectId(userId);
  const granularity = options.granularity || (options.preset === 'this_year' || options.preset === 'last_3_months' ? 'month' : 'day');
  const dateFormat = granularity === 'month' ? '%Y-%m' : '%Y-%m-%d';

  const match: Record<string, unknown> = {
    userId: uid,
    status: 'posted',
    type: { $in: ['income', 'expense'] },
    occurredAt: { $gte: range.from, $lte: range.to }
  };
  if (options.walletId) {
    match.walletId = new mongoose.Types.ObjectId(options.walletId);
  }

  const agg = await TransactionModel.aggregate([
    { $match: match },
    {
      $group: {
        _id: {
          bucket: {
            $dateToString: {
              format: dateFormat,
              date: '$occurredAt',
              timezone: 'Asia/Kolkata'
            }
          },
          type: '$type'
        },
        totalPaise: { $sum: '$amountPaise' }
      }
    },
    { $sort: { '_id.bucket': 1 } }
  ]);

  const bucketMap = new Map<string, { bucket: string; incomePaise: number; expensePaise: number; netPaise: number }>();

  for (const row of agg) {
    const key = row._id.bucket as string;
    const entry = bucketMap.get(key) || {
      bucket: key,
      incomePaise: 0,
      expensePaise: 0,
      netPaise: 0
    };
    if (row._id.type === 'income') entry.incomePaise += row.totalPaise;
    if (row._id.type === 'expense') entry.expensePaise += row.totalPaise;
    entry.netPaise = entry.incomePaise - entry.expensePaise;
    bucketMap.set(key, entry);
  }

  return {
    period: {
      from: range.fromIsoDate,
      to: range.toIsoDate,
      timezone: range.timezone
    },
    granularity,
    currency: 'INR' as const,
    series: Array.from(bucketMap.values())
  };
}
