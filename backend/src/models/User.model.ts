import mongoose, { Document, Schema } from 'mongoose';

export type UserRole = 'user' | 'admin';
export type UserStatus = 'active' | 'suspended' | 'deleted';
export type ThemeOption =
  | 'midnight-violet'
  | 'pure-obsidian'
  | 'pure-alabaster'
  | 'warm-espresso'
  | 'matcha-sage'
  | 'nordic-sky';

export interface IUserPreferences {
  currency: 'INR';
  locale: 'en-IN';
  timezone: 'Asia/Kolkata';
  theme: ThemeOption;
  notificationsEnabled: boolean;
  budgetAlertThresholdPercent: number;
}

export interface IUser extends Document {
  _id: mongoose.Types.ObjectId;
  name: string;
  email: string;
  passwordHash: string;
  status: UserStatus;
  role: UserRole;
  emailVerifiedAt: Date | null;
  emailVerificationTokenHash: string | null;
  emailVerificationExpiresAt: Date | null;
  passwordResetTokenHash: string | null;
  passwordResetExpiresAt: Date | null;
  preferences: IUserPreferences;
  aiQuotaUsedDate: string;
  aiQuotaUsedCount: number;
  createdAt: Date;
  updatedAt: Date;
}

const userSchema = new Schema<IUser>(
  {
    name: {
      type: String,
      required: true,
      trim: true,
      minlength: 2,
      maxlength: 80
    },
    email: {
      type: String,
      required: true,
      unique: true,
      trim: true,
      lowercase: true,
      maxlength: 160
    },
    passwordHash: {
      type: String,
      required: true,
      select: false
    },
    status: {
      type: String,
      enum: ['active', 'suspended', 'deleted'],
      default: 'active'
    },
    role: {
      type: String,
      enum: ['user', 'admin'],
      default: 'user'
    },
    emailVerifiedAt: { type: Date, default: null },
    emailVerificationTokenHash: { type: String, default: null, select: false },
    emailVerificationExpiresAt: { type: Date, default: null, select: false },
    passwordResetTokenHash: { type: String, default: null, select: false },
    passwordResetExpiresAt: { type: Date, default: null, select: false },
    preferences: {
      currency: { type: String, enum: ['INR'], default: 'INR' },
      locale: { type: String, enum: ['en-IN'], default: 'en-IN' },
      timezone: { type: String, enum: ['Asia/Kolkata'], default: 'Asia/Kolkata' },
      theme: {
        type: String,
        enum: [
          'midnight-violet',
          'pure-obsidian',
          'pure-alabaster',
          'warm-espresso',
          'matcha-sage',
          'nordic-sky'
        ],
        default: 'midnight-violet'
      },
      notificationsEnabled: { type: Boolean, default: true },
      budgetAlertThresholdPercent: { type: Number, min: 50, max: 100, default: 75 }
    },
    aiQuotaUsedDate: { type: String, default: '' },
    aiQuotaUsedCount: { type: Number, default: 0, min: 0 }
  },
  { timestamps: true }
);

export const UserModel = mongoose.model<IUser>('User', userSchema);
