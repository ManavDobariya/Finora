import mongoose, { Document, Schema } from 'mongoose';
import { isValidNonNegativePaise, isValidPositivePaise } from '../utils/money';

export interface ISavingsGoal extends Document {
  _id: mongoose.Types.ObjectId;
  userId: mongoose.Types.ObjectId;
  name: string;
  targetAmountPaise: number;
  currentSavedPaise: number;
  currency: 'INR';
  targetDate: Date | null;
  linkedWalletId: mongoose.Types.ObjectId | null;
  status: 'active' | 'completed' | 'paused';
  createdAt: Date;
  updatedAt: Date;
}

const savingsGoalSchema = new Schema<ISavingsGoal>(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    name: { type: String, required: true, trim: true, maxlength: 80 },
    targetAmountPaise: {
      type: Number,
      required: true,
      validate: {
        validator: isValidPositivePaise,
        message: 'targetAmountPaise must be a positive safe integer'
      }
    },
    currentSavedPaise: {
      type: Number,
      default: 0,
      validate: {
        validator: isValidNonNegativePaise,
        message: 'currentSavedPaise must be a non-negative safe integer'
      }
    },
    currency: { type: String, enum: ['INR'], default: 'INR' },
    targetDate: { type: Date, default: null },
    linkedWalletId: { type: Schema.Types.ObjectId, ref: 'Wallet', default: null },
    status: { type: String, enum: ['active', 'completed', 'paused'], default: 'active' }
  },
  { timestamps: true }
);

savingsGoalSchema.index({ userId: 1, status: 1 });

export const SavingsGoalModel = mongoose.model<ISavingsGoal>('SavingsGoal', savingsGoalSchema);
