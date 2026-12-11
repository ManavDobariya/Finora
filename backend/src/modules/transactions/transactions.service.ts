import mongoose from 'mongoose';
import { isTransactionsSupported } from '../../config/db';
import { CategoryModel } from '../../models/Category.model';
import { ITransaction, TransactionModel } from '../../models/Transaction.model';
import { WalletModel } from '../../models/Wallet.model';
import { recordAuditEvent } from '../../services/audit.service';
import { resolveDateRange } from '../../utils/dates';
import { Errors } from '../../utils/errors';
import { evaluateBudgetsForUser } from '../budgets/budgets.service';

function escapeRegex(str: string): string {
  return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

export function serializeTransaction(
  t: ITransaction & {
    walletName?: string;
    categoryName?: string;
    categoryColor?: string;
    categoryIcon?: string;
  }
) {
  return {
    id: t._id.toString(),
    walletId: t.walletId.toString(),
    walletName: t.walletName,
    type: t.type,
    amountPaise: t.amountPaise,
    currency: t.currency,
    categoryId: t.categoryId ? t.categoryId.toString() : null,
    categoryName: t.categoryName,
    categoryColor: t.categoryColor,
    categoryIcon: t.categoryIcon,
    merchant: t.merchant,
    description: t.description,
    notes: t.notes,
    occurredAt: t.occurredAt,
    sourceTimezone: t.sourceTimezone,
    source: t.source,
    status: t.status,
    voidedAt: t.voidedAt,
    voidReason: t.voidReason,
    transferId: t.transferId ? t.transferId.toString() : null,
    receiptId: t.receiptId ? t.receiptId.toString() : null,
    createdAt: t.createdAt,
    updatedAt: t.updatedAt
  };
}

export async function createTransactionForUser(
  userId: string,
  input: {
    walletId: string;
    type: 'expense' | 'income';
    amountPaise: number;
    currency: 'INR';
    categoryId: string;
    merchant?: string;
    description?: string;
    notes?: string;
    occurredAt?: string;
    source?: 'manual' | 'csv' | 'ocr' | 'qr' | 'recurring';
    receiptId?: string;
  },
  ctx: { requestId: string; ip?: string; idempotencyKey?: string }
) {
  if (ctx.idempotencyKey) {
    const existing = await TransactionModel.findOne({
      userId,
      idempotencyKey: ctx.idempotencyKey
    });
    if (existing) {
      return { transaction: serializeTransaction(existing), idempotentReplay: true };
    }
  }

  const [wallet, category] = await Promise.all([
    WalletModel.findOne({ _id: input.walletId, userId, archivedAt: null }),
    CategoryModel.findOne({
      _id: input.categoryId,
      isArchived: false,
      $or: [{ scope: 'system' }, { scope: 'user', userId }]
    })
  ]);

  if (!wallet) throw Errors.notFound('Active wallet not found');
  if (!category) throw Errors.notFound('Category not found');
  if (category.type !== input.type) {
    throw Errors.semantic(`Category "${category.name}" is for ${category.type}, not ${input.type}`);
  }

  const occurredAt = input.occurredAt ? new Date(input.occurredAt) : new Date();
  if (Number.isNaN(occurredAt.getTime())) {
    throw Errors.validation('Invalid occurredAt timestamp');
  }

  const delta = input.type === 'income' ? input.amountPaise : -input.amountPaise;

  const performWrite = async (session?: mongoose.ClientSession) => {
    const balanceFilter: Record<string, unknown> = {
      _id: wallet._id,
      userId,
      archivedAt: null
    };
    if (input.type === 'expense' && wallet.type !== 'card') {
      balanceFilter.currentBalancePaise = { $gte: input.amountPaise };
    }

    const updatedWallet = await WalletModel.findOneAndUpdate(
      balanceFilter,
      { $inc: { currentBalancePaise: delta } },
      { new: true, session }
    );

    if (!updatedWallet) {
      throw Errors.semantic('Insufficient wallet balance for this expense');
    }

    const [created] = await TransactionModel.create(
      [
        {
          userId,
          walletId: wallet._id,
          type: input.type,
          amountPaise: input.amountPaise,
          currency: input.currency,
          categoryId: category._id,
          merchant: input.merchant || '',
          description: input.description || '',
          notes: input.notes || '',
          occurredAt,
          sourceTimezone: 'Asia/Kolkata',
          source: input.source || 'manual',
          status: 'posted',
          receiptId: input.receiptId ? new mongoose.Types.ObjectId(input.receiptId) : null,
          ...(ctx.idempotencyKey ? { idempotencyKey: ctx.idempotencyKey } : {})
        }
      ],
      { session }
    );

    return created;
  };

  let created: ITransaction;
  if (isTransactionsSupported()) {
    const session = await mongoose.startSession();
    try {
      let txDoc!: ITransaction;
      await session.withTransaction(async () => {
        txDoc = await performWrite(session);
      });
      created = txDoc;
    } finally {
      await session.endSession();
    }
  } else {
    created = await performWrite();
  }

  await recordAuditEvent({
    userId,
    action: 'transaction.created',
    resourceType: 'transaction',
    resourceId: created._id.toString(),
    requestId: ctx.requestId,
    ip: ctx.ip,
    metadata: { type: created.type, amountPaise: created.amountPaise, source: created.source }
  });

  if (created.type === 'expense') {
    await evaluateBudgetsForUser(userId, category._id.toString());
  }

  return {
    transaction: {
      ...serializeTransaction(created),
      walletName: wallet.name,
      categoryName: category.name,
      categoryColor: category.color,
      categoryIcon: category.icon
    },
    idempotentReplay: false
  };
}

export async function listTransactionsForUser(
  userId: string,
  query: {
    page: number;
    limit: number;
    sortBy: 'occurredAt' | 'amountPaise' | 'createdAt';
    sortDir: 'asc' | 'desc';
    search?: string;
    type?: string;
    walletId?: string;
    categoryId?: string;
    source?: string;
    status?: string;
    from?: string;
    to?: string;
  }
) {
  const filter: Record<string, unknown> = { userId: new mongoose.Types.ObjectId(userId) };

  if (query.type) filter.type = query.type;
  if (query.walletId) filter.walletId = new mongoose.Types.ObjectId(query.walletId);
  if (query.categoryId) filter.categoryId = new mongoose.Types.ObjectId(query.categoryId);
  if (query.source) filter.source = query.source;
  if (query.status) filter.status = query.status;

  if (query.from || query.to) {
    const range = resolveDateRange(query.from, query.to);
    filter.occurredAt = { $gte: range.from, $lte: range.to };
  }

  if (query.search) {
    const safe = new RegExp(escapeRegex(query.search), 'i');
    filter.$or = [{ merchant: safe }, { description: safe }, { notes: safe }];
  }

  const sortDirection = query.sortDir === 'asc' ? 1 : -1;
  const sortSpec: Record<string, 1 | -1> = {
    [query.sortBy]: sortDirection,
    _id: sortDirection
  };

  const skip = (query.page - 1) * query.limit;

  const [items, total, wallets, categories] = await Promise.all([
    TransactionModel.find(filter).sort(sortSpec).skip(skip).limit(query.limit),
    TransactionModel.countDocuments(filter),
    WalletModel.find({ userId }).select('name').lean(),
    CategoryModel.find({
      $or: [{ scope: 'system' }, { scope: 'user', userId }]
    })
      .select('name color icon')
      .lean()
  ]);

  const walletMap = new Map(wallets.map((w) => [w._id.toString(), w.name]));
  const catMap = new Map(categories.map((c) => [c._id.toString(), c]));

  return {
    transactions: items.map((t) => {
      const cat = t.categoryId ? catMap.get(t.categoryId.toString()) : undefined;
      return {
        ...serializeTransaction(t),
        walletName: walletMap.get(t.walletId.toString()) || 'Wallet',
        categoryName: cat?.name || (t.transferId ? 'Transfer' : 'Uncategorized'),
        categoryColor: cat?.color || '#71809B',
        categoryIcon: cat?.icon || 'repeat'
      };
    }),
    pagination: {
      page: query.page,
      limit: query.limit,
      total,
      totalPages: Math.max(1, Math.ceil(total / query.limit))
    }
  };
}

export async function voidTransactionForUser(
  userId: string,
  transactionId: string,
  reason: string,
  ctx: { requestId: string; ip?: string }
) {
  const tx = await TransactionModel.findOne({ _id: transactionId, userId });
  if (!tx) throw Errors.notFound('Transaction not found');
  if (tx.status === 'voided') {
    throw Errors.conflict('Transaction is already voided');
  }
  if (tx.transferId) {
    throw Errors.semantic('Transfer ledger legs cannot be voided individually');
  }

  const reverseDelta = tx.type === 'expense' ? tx.amountPaise : -tx.amountPaise;

  const performVoid = async (session?: mongoose.ClientSession) => {
    const updatedTx = await TransactionModel.findOneAndUpdate(
      { _id: tx._id, userId, status: 'posted' },
      { $set: { status: 'voided', voidedAt: new Date(), voidReason: reason } },
      { new: true, session }
    );
    if (!updatedTx) {
      throw Errors.conflict('Transaction was already voided');
    }

    await WalletModel.updateOne(
      { _id: tx.walletId, userId },
      { $inc: { currentBalancePaise: reverseDelta } },
      { session }
    );

    return updatedTx;
  };

  let voided: ITransaction;
  if (isTransactionsSupported()) {
    const session = await mongoose.startSession();
    try {
      let doc!: ITransaction;
      await session.withTransaction(async () => {
        doc = await performVoid(session);
      });
      voided = doc;
    } finally {
      await session.endSession();
    }
  } else {
    voided = await performVoid();
  }

  await recordAuditEvent({
    userId,
    action: 'transaction.voided',
    resourceType: 'transaction',
    resourceId: transactionId,
    requestId: ctx.requestId,
    ip: ctx.ip,
    metadata: { reason, amountPaise: voided.amountPaise }
  });

  return serializeTransaction(voided);
}
