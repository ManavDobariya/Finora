import mongoose, { Document, Schema } from 'mongoose';

export interface IAiStructuredFact {
  label: string;
  amountPaise: number;
  currency: 'INR';
}

export interface IAiMoneySolution {
  title: string;
  problemDetected: string;
  steps: string[];
  estimatedMonthlyImpactPaise?: number;
  priority: 'high' | 'medium' | 'low';
}

export interface IAiNotificationHighlight {
  title: string;
  severity: 'info' | 'warning' | 'critical' | 'success';
  message: string;
}

export interface IAiStructuredPayload {
  answer: string;
  period: {
    from: string;
    to: string;
    timezone: 'Asia/Kolkata';
  };
  facts: IAiStructuredFact[];
  personalizedInstructions: string[];
  moneySolutions: IAiMoneySolution[];
  notificationHighlights: IAiNotificationHighlight[];
  limitations: string[];
}

export interface IAiMessage extends Document {
  _id: mongoose.Types.ObjectId;
  conversationId: mongoose.Types.ObjectId;
  userId: mongoose.Types.ObjectId;
  role: 'user' | 'assistant';
  content: string;
  structuredPayload: IAiStructuredPayload | null;
  modelName: string;
  latencyMs: number;
  tokenUsage: { inputTokens: number; outputTokens: number; totalTokens: number } | null;
  createdAt: Date;
}

const aiMessageSchema = new Schema<IAiMessage>(
  {
    conversationId: { type: Schema.Types.ObjectId, ref: 'AiConversation', required: true },
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    role: { type: String, enum: ['user', 'assistant'], required: true },
    content: { type: String, required: true, maxlength: 8000 },
    structuredPayload: { type: Schema.Types.Mixed, default: null },
    modelName: { type: String, default: '' },
    latencyMs: { type: Number, default: 0 },
    tokenUsage: { type: Schema.Types.Mixed, default: null }
  },
  { timestamps: { createdAt: true, updatedAt: false } }
);

aiMessageSchema.index({ userId: 1, conversationId: 1, createdAt: 1 });

export const AiMessageModel = mongoose.model<IAiMessage>('AiMessage', aiMessageSchema);
