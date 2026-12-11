import mongoose, { Document, Schema } from 'mongoose';

export type ImportRowValidationStatus = 'valid' | 'invalid' | 'possible_duplicate';
export type ImportRowCommitOutcome = 'pending' | 'imported' | 'skipped' | 'duplicate' | 'failed';

export interface IImportRow extends Document {
  _id: mongoose.Types.ObjectId;
  importId: mongoose.Types.ObjectId;
  userId: mongoose.Types.ObjectId;
  rowIndex: number;
  rawPreview: Record<string, string>;
  normalized: {
    occurredAt: Date | null;
    type: 'expense' | 'income' | null;
    amountPaise: number | null;
    merchant: string;
    description: string;
    reference: string;
    statementBalancePaise: number | null;
    suggestedCategoryId: mongoose.Types.ObjectId | null;
  };
  fingerprint: string;
  validationStatus: ImportRowValidationStatus;
  validationErrors: string[];
  selected: boolean;
  commitOutcome: ImportRowCommitOutcome;
  transactionId: mongoose.Types.ObjectId | null;
}

const importRowSchema = new Schema<IImportRow>(
  {
    importId: { type: Schema.Types.ObjectId, ref: 'Import', required: true },
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    rowIndex: { type: Number, required: true },
    rawPreview: { type: Schema.Types.Mixed, default: {} },
    normalized: {
      occurredAt: { type: Date, default: null },
      type: { type: String, enum: ['expense', 'income', null], default: null },
      amountPaise: { type: Number, default: null },
      merchant: { type: String, default: '' },
      description: { type: String, default: '' },
      reference: { type: String, default: '' },
      statementBalancePaise: { type: Number, default: null },
      suggestedCategoryId: { type: Schema.Types.ObjectId, ref: 'Category', default: null }
    },
    fingerprint: { type: String, required: true },
    validationStatus: {
      type: String,
      enum: ['valid', 'invalid', 'possible_duplicate'],
      required: true
    },
    validationErrors: [{ type: String }],
    selected: { type: Boolean, default: true },
    commitOutcome: {
      type: String,
      enum: ['pending', 'imported', 'skipped', 'duplicate', 'failed'],
      default: 'pending'
    },
    transactionId: { type: Schema.Types.ObjectId, ref: 'Transaction', default: null }
  },
  { timestamps: true }
);

importRowSchema.index({ importId: 1, rowIndex: 1 });
importRowSchema.index({ userId: 1, fingerprint: 1 });

export const ImportRowModel = mongoose.model<IImportRow>('ImportRow', importRowSchema);
