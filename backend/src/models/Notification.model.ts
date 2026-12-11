import mongoose, { Document, Schema } from 'mongoose';

export type NotificationType =
  | 'budget_warning'
  | 'budget_exceeded'
  | 'bill_due'
  | 'subscription_renewal'
  | 'import_completed'
  | 'receipt_ready'
  | 'ai_insight'
  | 'security_alert';

export type NotificationSeverity = 'info' | 'warning' | 'critical' | 'success';

export interface INotification extends Document {
  _id: mongoose.Types.ObjectId;
  userId: mongoose.Types.ObjectId;
  eventKey: string;
  type: NotificationType;
  severity: NotificationSeverity;
  title: string;
  message: string;
  actionUrl: string | null;
  resourceType: string | null;
  resourceId: string | null;
  readAt: Date | null;
  deliveryStatus: 'pending' | 'delivered' | 'failed';
  createdAt: Date;
  updatedAt: Date;
}

const notificationSchema = new Schema<INotification>(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    eventKey: { type: String, required: true, maxlength: 180 },
    type: {
      type: String,
      enum: [
        'budget_warning',
        'budget_exceeded',
        'bill_due',
        'subscription_renewal',
        'import_completed',
        'receipt_ready',
        'ai_insight',
        'security_alert'
      ],
      required: true
    },
    severity: {
      type: String,
      enum: ['info', 'warning', 'critical', 'success'],
      default: 'info'
    },
    title: { type: String, required: true, maxlength: 120 },
    message: { type: String, required: true, maxlength: 500 },
    actionUrl: { type: String, default: null, maxlength: 200 },
    resourceType: { type: String, default: null, maxlength: 40 },
    resourceId: { type: String, default: null, maxlength: 64 },
    readAt: { type: Date, default: null },
    deliveryStatus: {
      type: String,
      enum: ['pending', 'delivered', 'failed'],
      default: 'delivered'
    }
  },
  { timestamps: true }
);

// PDF 01 & PDF 06: inbox index + unique eventKey per user
notificationSchema.index({ userId: 1, readAt: 1, createdAt: -1 });
notificationSchema.index({ userId: 1, eventKey: 1 }, { unique: true });

export const NotificationModel = mongoose.model<INotification>('Notification', notificationSchema);
