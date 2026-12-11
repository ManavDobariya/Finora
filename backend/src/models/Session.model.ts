import mongoose, { Document, Schema } from 'mongoose';

export interface ISession extends Document {
  _id: mongoose.Types.ObjectId;
  userId: mongoose.Types.ObjectId;
  refreshTokenHash: string;
  familyId: string;
  userAgent: string;
  ipHash: string;
  createdAt: Date;
  expiresAt: Date;
  revokedAt: Date | null;
  lastUsedAt: Date;
}

const sessionSchema = new Schema<ISession>(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    refreshTokenHash: { type: String, required: true, select: false },
    familyId: { type: String, required: true, index: true },
    userAgent: { type: String, default: 'unknown', maxlength: 256 },
    ipHash: { type: String, default: '' },
    expiresAt: { type: Date, required: true },
    revokedAt: { type: Date, default: null },
    lastUsedAt: { type: Date, default: () => new Date() }
  },
  { timestamps: { createdAt: true, updatedAt: false } }
);

// Deliberate TTL expiry policy for expired sessions (PDF 01)
sessionSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });
sessionSchema.index({ userId: 1, revokedAt: 1, createdAt: -1 });
sessionSchema.index({ refreshTokenHash: 1 });

export const SessionModel = mongoose.model<ISession>('Session', sessionSchema);
