import mongoose, { Document, Schema } from 'mongoose';
import { isValidPositivePaise } from '../utils/money';

export type TransactionType =
  | 'expense'
  | 'income'
  | 'transfer_out'
  | 'transfer_in'
  | 'opening_adjustment';
export type TransactionSource = 'manual' | 'csv' | 'ocr' | 'qr' | 'transfer' | 'recurring';
export type TransactionStatus = 'posted' | 'voided';

export interface ITransaction extends Document {
  _id: mongoose.Types.ObjectId;
  userId: mongoose.Types.ObjectId;
  walletId: mongoose.Types.ObjectId;
  type: TransactionType;
  amountPaise: number;
  currency: 'INR';
  categoryId: mongoose.Types.ObjectId | null;
  merchant: string;
  description: string;
  notes: string;
  occurredAt: Date;
  sourceTimezone: string;
  source: TransactionSource;
  status: TransactionStatus;
  voidedAt: Date | null;
  voidReason: string | null;
  reversalTransactionId: mongoose.Types.ObjectId | null;
  transferId: mongoose.Types.ObjectId | null;
  receiptId: mongoose.Types.ObjectId | null;
  importId: mongoose.Types.ObjectId | null;
  idempotencyKey?: string;
  createdAt: Date;
  updatedAt: Date;
}

const transactionSchema = new Schema<ITransaction>(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    walletId: { type: Schema.Types.ObjectId, ref: 'Wallet', required: true },
    type: {
      type: String,
      enum: ['expense', 'income', 'transfer_out', 'transfer_in', 'opening_adjustment'],
      required: true
    },
    amountPaise: {
      type: Number,
      required: true,
      validate: {
        validator: isValidPositivePaise,
        message: 'amountPaise must be a positive safe integer'
      }
    },
    currency: { type: String, enum: ['INR'], default: 'INR', required: true },
    categoryId: { type: Schema.Types.ObjectId, ref: 'Category', default: null },
    merchant: { type: String, trim: true, default: '', maxlength: 120 },
    description: { type: String, trim: true, default: '', maxlength: 300 },
    notes: { type: String, trim: true, default: '', maxlength: 1000 },
    occurredAt: { type: Date, required: true },
    sourceTimezone: { type: String, default: 'Asia/Kolkata', maxlength: 40 },
    source: {
      type: String,
      enum: ['manual', 'csv', 'ocr', 'qr', 'transfer', 'recurring'],
      default: 'manual',
      required: true
    },
    status: {
      type: String,
      enum: ['posted', 'voided'],
      default: 'posted',
      required: true
    },
    voidedAt: { type: Date, default: null },
    voidReason: { type: String, default: null, maxlength: 240 },
    reversalTransactionId: { type: Schema.Types.ObjectId, ref: 'Transaction', default: null },
    transferId: { type: Schema.Types.ObjectId, ref: 'Transfer', default: null },
    receiptId: { type: Schema.Types.ObjectId, ref: 'Receipt', default: null },
    importId: { type: Schema.Types.ObjectId, ref: 'Import', default: null },
    idempotencyKey: { type: String, trim: true, maxlength: 128 }
  },
  { timestamps: true }
);

// PDF 01 required indexes
transactionSchema.index({ userId: 1, occurredAt: -1, _id: -1 });
transactionSchema.index({ userId: 1, walletId: 1, occurredAt: -1 });
transactionSchema.index({ userId: 1, categoryId: 1, occurredAt: -1 });
transactionSchema.index(
  { userId: 1, idempotencyKey: 1 },
  { unique: true, partialFilterExpression: { idempotencyKey: { $type: 'string' } } }
);

export const TransactionModel = mongoose.model<ITransaction>('Transaction', transactionSchema);
