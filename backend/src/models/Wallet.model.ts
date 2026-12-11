import mongoose, { Document, Schema } from 'mongoose';
import { isValidNonNegativePaise } from '../utils/money';

export type WalletType = 'cash' | 'bank' | 'upi' | 'card' | 'savings';

export interface IWallet extends Document {
  _id: mongoose.Types.ObjectId;
  userId: mongoose.Types.ObjectId;
  name: string;
  type: WalletType;
  currency: 'INR';
  openingBalancePaise: number;
  currentBalancePaise: number;
  institutionLabel?: string;
  archivedAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
}

const walletSchema = new Schema<IWallet>(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    name: { type: String, required: true, trim: true, minlength: 1, maxlength: 60 },
    type: {
      type: String,
      enum: ['cash', 'bank', 'upi', 'card', 'savings'],
      required: true
    },
    currency: { type: String, enum: ['INR'], default: 'INR', required: true },
    openingBalancePaise: {
      type: Number,
      required: true,
      default: 0,
      validate: {
        validator: isValidNonNegativePaise,
        message: 'openingBalancePaise must be a non-negative safe integer'
      }
    },
    currentBalancePaise: {
      type: Number,
      required: true,
      default: 0,
      validate: {
        validator: (v: unknown) => typeof v === 'number' && Number.isSafeInteger(v),
        message: 'currentBalancePaise must be a safe integer'
      }
    },
    institutionLabel: { type: String, trim: true, maxlength: 60 },
    archivedAt: { type: Date, default: null }
  },
  { timestamps: true }
);

walletSchema.index({ userId: 1, archivedAt: 1 });

export const WalletModel = mongoose.model<IWallet>('Wallet', walletSchema);
