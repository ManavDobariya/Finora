import { NotificationModel, NotificationSeverity, NotificationType } from '../../models/Notification.model';
import { BillModel } from '../../models/Bill.model';
import { SubscriptionModel } from '../../models/Subscription.model';
import { formatInrFromPaise } from '../../utils/money';

export interface CreateNotificationInput {
  userId: string;
  eventKey: string;
  type: NotificationType;
  severity: NotificationSeverity;
  title: string;
  message: string;
  actionUrl?: string;
  resourceType?: string;
  resourceId?: string;
}

export async function createNotificationIdempotent(input: CreateNotificationInput) {
  try {
    const doc = await NotificationModel.findOneAndUpdate(
      { userId: input.userId, eventKey: input.eventKey },
      {
        $setOnInsert: {
          userId: input.userId,
          eventKey: input.eventKey,
          type: input.type,
          severity: input.severity,
          title: input.title,
          message: input.message,
          actionUrl: input.actionUrl || null,
          resourceType: input.resourceType || null,
          resourceId: input.resourceId || null,
          deliveryStatus: 'delivered',
          readAt: null
        }
      },
      { upsert: true, new: true }
    );
    return doc;
  } catch {
    return null;
  }
}

export async function evaluateUpcomingRemindersForUser(userId: string): Promise<number> {
  const now = new Date();
  const in7Days = new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000);
  let createdCount = 0;

  // Upcoming or overdue bills
  const bills = await BillModel.find({
    userId,
    status: { $in: ['upcoming', 'overdue'] },
    dueDate: { $lte: in7Days }
  });

  for (const bill of bills) {
    const isOverdue = bill.dueDate < now;
    if (isOverdue && bill.status !== 'overdue') {
      bill.status = 'overdue';
      await bill.save();
    }
    const dayKey = bill.dueDate.toISOString().slice(0, 10);
    const eventKey = `bill:${bill._id.toString()}:${dayKey}:${isOverdue ? 'overdue' : 'due_soon'}`;
    const res = await createNotificationIdempotent({
      userId,
      eventKey,
      type: 'bill_due',
      severity: isOverdue ? 'critical' : 'warning',
      title: isOverdue ? `Overdue bill: ${bill.name}` : `Upcoming bill: ${bill.name}`,
      message: `${bill.name} (${formatInrFromPaise(bill.amountPaise)}) ${
        isOverdue ? 'was due on' : 'is due on'
      } ${dayKey}.`,
      actionUrl: '/app/budgets',
      resourceType: 'bill',
      resourceId: bill._id.toString()
    });
    if (res) createdCount++;
  }

  // Active subscriptions renewing within 5 days
  const in5Days = new Date(now.getTime() + 5 * 24 * 60 * 60 * 1000);
  const subs = await SubscriptionModel.find({
    userId,
    status: 'active',
    nextRenewalDate: { $lte: in5Days }
  });

  for (const sub of subs) {
    const dayKey = sub.nextRenewalDate.toISOString().slice(0, 10);
    const eventKey = `subscription:${sub._id.toString()}:${dayKey}:renewal`;
    const res = await createNotificationIdempotent({
      userId,
      eventKey,
      type: 'subscription_renewal',
      severity: 'info',
      title: `Subscription renewing: ${sub.name}`,
      message: `${sub.name} (${formatInrFromPaise(sub.amountPaise)}/${sub.cadence}) renews on ${dayKey}.`,
      actionUrl: '/app/budgets',
      resourceType: 'subscription',
      resourceId: sub._id.toString()
    });
    if (res) createdCount++;
  }

  return createdCount;
}
