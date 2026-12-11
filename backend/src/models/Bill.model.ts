import mongoose, { Document, Schema } from 'mongoose';
import { isValidPositivePaise } from '../utils/money';

export interface IBill extends Document {
  _id: mongoose.Types.ObjectId;
  userId: mongoose.Types.ObjectId;
  name: string;
  categoryId: mongoose.Types.ObjectId | null;
  walletId: mongoose.Types.ObjectId | null;
  amountPaise: number;
  currency: 'INR';
  dueDate: Date;
  cadence: 'one_time' | 'monthly' | 'quarterly' | 'yearly';
  status: 'upcoming' | 'paid' | 'overdue';
  reminderDaysBefore: number;
  lastPaidAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
}

const billSchema = new Schema<IBill>(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    name: { type: String, required: true, trim: true, maxlength: 80 },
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
    dueDate: { type: Date, required: true },
    cadence: {
      type: String,
      enum: ['one_time', 'monthly', 'quarterly', 'yearly'],
      default: 'monthly'
    },
    status: {
      type: String,
      enum: ['upcoming', 'paid', 'overdue'],
      default: 'upcoming'
    },
    reminderDaysBefore: { type: Number, min: 0, max: 30, default: 3 },
    lastPaidAt: { type: Date, default: null }
  },
  { timestamps: true }
);

billSchema.index({ userId: 1, dueDate: 1, status: 1 });

export const BillModel = mongoose.model<IBill>('Bill', billSchema);
