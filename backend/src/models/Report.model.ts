import mongoose, { Document, Schema } from 'mongoose';

export interface IReport extends Document {
  _id: mongoose.Types.ObjectId;
  userId: mongoose.Types.ObjectId;
  type: 'transactions_csv' | 'monthly_summary_csv';
  params: Record<string, unknown>;
  status: 'queued' | 'processing' | 'ready' | 'failed';
  storageKey: string | null;
  filename: string;
  checksum: string | null;
  expiresAt: Date;
  createdAt: Date;
  updatedAt: Date;
}

const reportSchema = new Schema<IReport>(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    type: {
      type: String,
      enum: ['transactions_csv', 'monthly_summary_csv'],
      required: true
    },
    params: { type: Schema.Types.Mixed, default: {} },
    status: {
      type: String,
      enum: ['queued', 'processing', 'ready', 'failed'],
      default: 'queued'
    },
    storageKey: { type: String, default: null },
    filename: { type: String, required: true },
    checksum: { type: String, default: null },
    expiresAt: { type: Date, required: true }
  },
  { timestamps: true }
);

reportSchema.index({ userId: 1, createdAt: -1 });
reportSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });

export const ReportModel = mongoose.model<IReport>('Report', reportSchema);
