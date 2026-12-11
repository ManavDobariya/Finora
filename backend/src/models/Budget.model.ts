import mongoose, { Document, Schema } from 'mongoose';
import { isValidPositivePaise } from '../utils/money';

export type BudgetPeriod = 'weekly' | 'monthly' | 'quarterly' | 'yearly';

export interface IBudget extends Document {
  _id: mongoose.Types.ObjectId;
  userId: mongoose.Types.ObjectId;
  categoryId: mongoose.Types.ObjectId;
  name: string;
  period: BudgetPeriod;
  limitPaise: number;
  currency: 'INR';
  startDate: Date;
  rolloverEnabled: boolean;
  alertThresholdPercent: number;
  archivedAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
}

const budgetSchema = new Schema<IBudget>(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    categoryId: { type: Schema.Types.ObjectId, ref: 'Category', required: true },
    name: { type: String, trim: true, default: '', maxlength: 80 },
    period: {
      type: String,
      enum: ['weekly', 'monthly', 'quarterly', 'yearly'],
      required: true,
      default: 'monthly'
    },
    limitPaise: {
      type: Number,
      required: true,
      validate: {
        validator: isValidPositivePaise,
        message: 'limitPaise must be a positive safe integer'
      }
    },
    currency: { type: String, enum: ['INR'], default: 'INR', required: true },
    startDate: { type: Date, required: true },
    rolloverEnabled: { type: Boolean, default: false },
    alertThresholdPercent: { type: Number, min: 50, max: 100, default: 75 },
    archivedAt: { type: Date, default: null }
  },
  { timestamps: true }
);

budgetSchema.index({ userId: 1, archivedAt: 1, categoryId: 1 });

export const BudgetModel = mongoose.model<IBudget>('Budget', budgetSchema);
