import mongoose, { Document, Schema } from 'mongoose';

export type VectorSourceType =
  | 'transaction_note'
  | 'receipt'
  | 'bill'
  | 'goal'
  | 'education_playbook';

export interface IAiVector extends Document {
  _id: mongoose.Types.ObjectId;
  userId: mongoose.Types.ObjectId | null;
  scope: 'user' | 'system_playbook';
  sourceType: VectorSourceType;
  sourceId: string;
  title: string;
  text: string;
  tags: string[];
  modelVersion: string;
  contentHash: string;
  sensitivity: 'private' | 'public_guidance';
  embedding: number[];
  createdAt: Date;
  updatedAt: Date;
}

const aiVectorSchema = new Schema<IAiVector>(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', default: null },
    scope: { type: String, enum: ['user', 'system_playbook'], required: true },
    sourceType: {
      type: String,
      enum: ['transaction_note', 'receipt', 'bill', 'goal', 'education_playbook'],
      required: true
    },
    sourceId: { type: String, required: true, maxlength: 120 },
    title: { type: String, required: true, maxlength: 160 },
    text: { type: String, required: true, maxlength: 2500 },
    tags: [{ type: String }],
    modelVersion: { type: String, required: true, maxlength: 60 },
    contentHash: { type: String, required: true, maxlength: 80 },
    sensitivity: {
      type: String,
      enum: ['private', 'public_guidance'],
      default: 'private'
    },
    embedding: [{ type: Number }]
  },
  { timestamps: true }
);

aiVectorSchema.index({ scope: 1, userId: 1, sourceType: 1 });
aiVectorSchema.index({ userId: 1, sourceId: 1, contentHash: 1 });

export const AiVectorModel = mongoose.model<IAiVector>('AiVector', aiVectorSchema);
