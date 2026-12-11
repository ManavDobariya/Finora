import mongoose, { Document, Schema } from 'mongoose';
import { isValidPositivePaise } from '../utils/money';

export type TransferStatus = 'pending' | 'debit_applied' | 'completed' | 'failed' | 'reversed';

export interface ITransfer extends Document {
  _id: mongoose.Types.ObjectId;
  userId: mongoose.Types.ObjectId;
  fromWalletId: mongoose.Types.ObjectId;
  toWalletId: mongoose.Types.ObjectId;
  amountPaise: number;
  currency: 'INR';
  debitTransactionId: mongoose.Types.ObjectId | null;
  creditTransactionId: mongoose.Types.ObjectId | null;
  note: string;
  occurredAt: Date;
  status: TransferStatus;
  idempotencyKey?: string;
  failureReason?: string;
  createdAt: Date;
  updatedAt: Date;
}

const transferSchema = new Schema<ITransfer>(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    fromWalletId: { type: Schema.Types.ObjectId, ref: 'Wallet', required: true },
    toWalletId: { type: Schema.Types.ObjectId, ref: 'Wallet', required: true },
    amountPaise: {
      type: Number,
      required: true,
      validate: {
        validator: isValidPositivePaise,
        message: 'amountPaise must be a positive safe integer'
      }
    },
    currency: { type: String, enum: ['INR'], default: 'INR', required: true },
    debitTransactionId: { type: Schema.Types.ObjectId, ref: 'Transaction', default: null },
    creditTransactionId: { type: Schema.Types.ObjectId, ref: 'Transaction', default: null },
    note: { type: String, trim: true, default: '', maxlength: 240 },
    occurredAt: { type: Date, required: true, default: () => new Date() },
    status: {
      type: String,
      enum: ['pending', 'debit_applied', 'completed', 'failed', 'reversed'],
      default: 'pending'
    },
    idempotencyKey: { type: String, trim: true, maxlength: 128 },
    failureReason: { type: String, maxlength: 240 }
  },
  { timestamps: true }
);

transferSchema.index({ userId: 1, createdAt: -1 });
transferSchema.index(
  { userId: 1, idempotencyKey: 1 },
  { unique: true, partialFilterExpression: { idempotencyKey: { $type: 'string' } } }
);

export const TransferModel = mongoose.model<ITransfer>('Transfer', transferSchema);
