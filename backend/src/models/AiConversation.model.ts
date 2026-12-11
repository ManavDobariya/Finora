import mongoose, { Document, Schema } from 'mongoose';

export interface IAiConversation extends Document {
  _id: mongoose.Types.ObjectId;
  userId: mongoose.Types.ObjectId;
  title: string;
  lastMessageAt: Date;
  createdAt: Date;
  updatedAt: Date;
}

const aiConversationSchema = new Schema<IAiConversation>(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    title: { type: String, required: true, trim: true, maxlength: 140 },
    lastMessageAt: { type: Date, default: () => new Date() }
  },
  { timestamps: true }
);

aiConversationSchema.index({ userId: 1, lastMessageAt: -1 });

export const AiConversationModel = mongoose.model<IAiConversation>(
  'AiConversation',
  aiConversationSchema
);
