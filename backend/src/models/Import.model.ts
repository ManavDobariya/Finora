import mongoose, { Document, Schema } from 'mongoose';

export type ImportStatus =
  | 'uploaded'
  | 'parsing'
  | 'preview_ready'
  | 'awaiting_confirmation'
  | 'committing'
  | 'completed'
  | 'failed'
  | 'cancelled';

export interface IColumnMapping {
  date: string;
  description: string;
  debit?: string;
  credit?: string;
  amount?: string;
  type?: string;
  reference?: string;
  balance?: string;
}

export interface IImport extends Document {
  _id: mongoose.Types.ObjectId;
  userId: mongoose.Types.ObjectId;
  walletId: mongoose.Types.ObjectId;
  filename: string;
  storageKey: string;
  sizeBytes: number;
  status: ImportStatus;
  headers: string[];
  columnMapping: IColumnMapping | null;
  totalRows: number;
  validRows: number;
  invalidRows: number;
  duplicateRows: number;
  committedCount: number;
  skippedCount: number;
  failedCount: number;
  idempotencyKey?: string;
  errorCode: string | null;
  createdAt: Date;
  updatedAt: Date;
}

const importSchema = new Schema<IImport>(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    walletId: { type: Schema.Types.ObjectId, ref: 'Wallet', required: true },
    filename: { type: String, required: true, maxlength: 180 },
    storageKey: { type: String, required: true },
    sizeBytes: { type: Number, required: true, min: 1 },
    status: {
      type: String,
      enum: [
        'uploaded',
        'parsing',
        'preview_ready',
        'awaiting_confirmation',
        'committing',
        'completed',
        'failed',
        'cancelled'
      ],
      default: 'uploaded',
      required: true
    },
    headers: [{ type: String }],
    columnMapping: {
      type: new Schema(
        {
          date: String,
          description: String,
          debit: String,
          credit: String,
          amount: String,
          type: String,
          reference: String,
          balance: String
        },
        { _id: false }
      ),
      default: null
    },
    totalRows: { type: Number, default: 0 },
    validRows: { type: Number, default: 0 },
    invalidRows: { type: Number, default: 0 },
    duplicateRows: { type: Number, default: 0 },
    committedCount: { type: Number, default: 0 },
    skippedCount: { type: Number, default: 0 },
    failedCount: { type: Number, default: 0 },
    idempotencyKey: { type: String, trim: true, maxlength: 128 },
    errorCode: { type: String, default: null }
  },
  { timestamps: true }
);

importSchema.index({ userId: 1, createdAt: -1 });
importSchema.index(
  { userId: 1, idempotencyKey: 1 },
  { unique: true, partialFilterExpression: { idempotencyKey: { $type: 'string' } } }
);

export const ImportModel = mongoose.model<IImport>('Import', importSchema);
