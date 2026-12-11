import mongoose, { Document, Schema } from 'mongoose';

export type ReceiptOcrStatus =
  | 'uploaded'
  | 'queued'
  | 'processing'
  | 'review_required'
  | 'confirmed'
  | 'linked_to_transaction'
  | 'failed'
  | 'expired';

export type ReceiptReviewStatus = 'pending' | 'approved' | 'rejected';

export interface IReceiptItem {
  name: string;
  quantity: number;
  amountPaise: number;
}

export interface IReceiptDraft {
  merchant: string;
  occurredAt: string | null;
  items: IReceiptItem[];
  taxPaise: number;
  totalPaise: number | null;
  confidence: number;
  warnings: string[];
}

export interface IReceipt extends Document {
  _id: mongoose.Types.ObjectId;
  userId: mongoose.Types.ObjectId;
  storageKey: string;
  originalFilename: string;
  mimeType: string;
  sizeBytes: number;
  width: number | null;
  height: number | null;
  ocrStatus: ReceiptOcrStatus;
  rawText: string;
  extractedDraft: IReceiptDraft | null;
  reviewStatus: ReceiptReviewStatus;
  transactionId: mongoose.Types.ObjectId | null;
  errorCode: string | null;
  createdAt: Date;
  updatedAt: Date;
}

const receiptSchema = new Schema<IReceipt>(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    storageKey: { type: String, required: true, unique: true },
    originalFilename: { type: String, required: true, maxlength: 180 },
    mimeType: { type: String, required: true, maxlength: 80 },
    sizeBytes: { type: Number, required: true, min: 1 },
    width: { type: Number, default: null },
    height: { type: Number, default: null },
    ocrStatus: {
      type: String,
      enum: [
        'uploaded',
        'queued',
        'processing',
        'review_required',
        'confirmed',
        'linked_to_transaction',
        'failed',
        'expired'
      ],
      default: 'uploaded',
      required: true
    },
    rawText: { type: String, default: '', maxlength: 12000 },
    extractedDraft: {
      type: new Schema(
        {
          merchant: { type: String, default: '' },
          occurredAt: { type: String, default: null },
          items: [
            {
              name: { type: String, required: true },
              quantity: { type: Number, default: 1 },
              amountPaise: { type: Number, required: true }
            }
          ],
          taxPaise: { type: Number, default: 0 },
          totalPaise: { type: Number, default: null },
          confidence: { type: Number, default: 0 },
          warnings: [{ type: String }]
        },
        { _id: false }
      ),
      default: null
    },
    reviewStatus: {
      type: String,
      enum: ['pending', 'approved', 'rejected'],
      default: 'pending',
      required: true
    },
    transactionId: { type: Schema.Types.ObjectId, ref: 'Transaction', default: null },
    errorCode: { type: String, default: null }
  },
  { timestamps: true }
);

receiptSchema.index({ userId: 1, createdAt: -1 });

export const ReceiptModel = mongoose.model<IReceipt>('Receipt', receiptSchema);
