import mongoose, { Document, Schema } from 'mongoose';

export type JobStatus = 'queued' | 'processing' | 'completed' | 'failed' | 'dead_letter';

export interface IJob extends Document {
  _id: mongoose.Types.ObjectId;
  userId: mongoose.Types.ObjectId | null;
  type:
    | 'budget_evaluation'
    | 'bill_reminders'
    | 'subscription_reminders'
    | 'receipt_ocr'
    | 'csv_import'
    | 'monthly_report'
    | 'balance_reconciliation'
    | 'notification_delivery';
  payload: Record<string, unknown>;
  status: JobStatus;
  attempts: number;
  maxAttempts: number;
  scheduledAt: Date;
  startedAt: Date | null;
  completedAt: Date | null;
  errorCode: string | null;
  errorMessage: string | null;
  correlationId: string;
  idempotencyKey?: string;
  createdAt: Date;
  updatedAt: Date;
}

const jobSchema = new Schema<IJob>(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', default: null },
    type: {
      type: String,
      enum: [
        'budget_evaluation',
        'bill_reminders',
        'subscription_reminders',
        'receipt_ocr',
        'csv_import',
        'monthly_report',
        'balance_reconciliation',
        'notification_delivery'
      ],
      required: true
    },
    payload: { type: Schema.Types.Mixed, default: {} },
    status: {
      type: String,
      enum: ['queued', 'processing', 'completed', 'failed', 'dead_letter'],
      default: 'queued'
    },
    attempts: { type: Number, default: 0 },
    maxAttempts: { type: Number, default: 3 },
    scheduledAt: { type: Date, default: () => new Date() },
    startedAt: { type: Date, default: null },
    completedAt: { type: Date, default: null },
    errorCode: { type: String, default: null },
    errorMessage: { type: String, default: null },
    correlationId: { type: String, required: true },
    idempotencyKey: { type: String }
  },
  { timestamps: true }
);

jobSchema.index({ status: 1, scheduledAt: 1 });
jobSchema.index(
  { idempotencyKey: 1 },
  { unique: true, partialFilterExpression: { idempotencyKey: { $type: 'string' } } }
);

export const JobModel = mongoose.model<IJob>('Job', jobSchema);
