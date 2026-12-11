import mongoose, { Document, Schema } from 'mongoose';
import { isValidPositivePaise } from '../utils/money';

export interface ISubscription extends Document {
  _id: mongoose.Types.ObjectId;
  userId: mongoose.Types.ObjectId;
  name: string;
  merchant: string;
  categoryId: mongoose.Types.ObjectId | null;
  walletId: mongoose.Types.ObjectId | null;
  amountPaise: number;
  currency: 'INR';
  cadence: 'monthly' | 'quarterly' | 'yearly';
  nextRenewalDate: Date;
  status: 'active' | 'paused' | 'cancelled';
  autoRenew: boolean;
  createdAt: Date;
  updatedAt: Date;
}

const subscriptionSchema = new Schema<ISubscription>(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    name: { type: String, required: true, trim: true, maxlength: 80 },
    merchant: { type: String, trim: true, default: '', maxlength: 80 },
    categoryId: { type: Schema.Types.ObjectId, ref: 'Category', default: null },
    walletId: { type: Schema.Types.ObjectId, ref: 'Wallet', default: null },
    amountPaise: {
      type: Number,
      required: true,
      validate: {
        validator: isValidPositivePaise,
        message: 'amountPaise must be a positive safe integer'
      }
    },
    currency: { type: String, enum: ['INR'], default: 'INR' },
    cadence: { type: String, enum: ['monthly', 'quarterly', 'yearly'], default: 'monthly' },
    nextRenewalDate: { type: Date, required: true },
    status: { type: String, enum: ['active', 'paused', 'cancelled'], default: 'active' },
    autoRenew: { type: Boolean, default: true }
  },
  { timestamps: true }
);

subscriptionSchema.index({ userId: 1, status: 1, nextRenewalDate: 1 });

export const SubscriptionModel = mongoose.model<ISubscription>('Subscription', subscriptionSchema);
