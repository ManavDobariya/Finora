import crypto from 'crypto';
import { JobModel } from '../models/Job.model';
import { evaluateBudgetsForUser } from '../modules/budgets/budgets.service';
import { evaluateUpcomingRemindersForUser } from '../modules/notifications/notifications.service';
import { UserModel } from '../models/User.model';
import { logger } from '../utils/logger';

export async function enqueueJob(input: {
  userId?: string | null;
  type:
    | 'budget_evaluation'
    | 'bill_reminders'
    | 'subscription_reminders'
    | 'receipt_ocr'
    | 'csv_import'
    | 'monthly_report'
    | 'balance_reconciliation'
    | 'notification_delivery';
  payload?: Record<string, unknown>;
  idempotencyKey?: string;
  correlationId?: string;
}) {
  if (input.idempotencyKey) {
    const existing = await JobModel.findOne({ idempotencyKey: input.idempotencyKey });
    if (existing) return existing;
  }

  return JobModel.create({
    userId: input.userId || null,
    type: input.type,
    payload: input.payload || {},
    status: 'queued',
    attempts: 0,
    maxAttempts: 3,
    scheduledAt: new Date(),
    correlationId: input.correlationId || crypto.randomUUID(),
    ...(input.idempotencyKey ? { idempotencyKey: input.idempotencyKey } : {})
  });
}

export async function getQueueMetrics() {
  const [queued, processing, failed, deadLetter] = await Promise.all([
    JobModel.countDocuments({ status: 'queued' }),
    JobModel.countDocuments({ status: 'processing' }),
    JobModel.countDocuments({ status: 'failed' }),
    JobModel.countDocuments({ status: 'dead_letter' })
  ]);
  return { queued, processing, failed, deadLetter };
}

let workerTimer: NodeJS.Timeout | null = null;

export function startBackgroundJobWorker(): void {
  if (workerTimer) return;

  // Run periodic reminder & budget checks every 60 seconds in non-test environments
  workerTimer = setInterval(async () => {
    try {
      const pendingJobs = await JobModel.find({
        status: { $in: ['queued', 'failed'] },
        scheduledAt: { $lte: new Date() }
      })
        .sort({ scheduledAt: 1 })
        .limit(10);

      for (const job of pendingJobs) {
        const claimed = await JobModel.findOneAndUpdate(
          { _id: job._id, status: { $in: ['queued', 'failed'] } },
          { $set: { status: 'processing', startedAt: new Date() }, $inc: { attempts: 1 } },
          { new: true }
        );
        if (!claimed) continue;

        try {
          if (claimed.type === 'budget_evaluation' && claimed.userId) {
            await evaluateBudgetsForUser(claimed.userId.toString());
          } else if (
            (claimed.type === 'bill_reminders' || claimed.type === 'subscription_reminders') &&
            claimed.userId
          ) {
            await evaluateUpcomingRemindersForUser(claimed.userId.toString());
          }

          claimed.status = 'completed';
          claimed.completedAt = new Date();
          await claimed.save();
        } catch (err) {
          const isPermanent = claimed.attempts >= claimed.maxAttempts;
          const backoffMs = Math.pow(2, claimed.attempts) * 2000 + Math.floor(Math.random() * 1000);
          claimed.status = isPermanent ? 'dead_letter' : 'failed';
          claimed.scheduledAt = new Date(Date.now() + backoffMs);
          claimed.errorCode = 'JOB_EXECUTION_ERROR';
          claimed.errorMessage = err instanceof Error ? err.message : 'Unknown worker error';
          await claimed.save();
        }
      }

      // Sweep active users' due bills/subscriptions
      const activeUsers = await UserModel.find({ status: 'active' }).select('_id').limit(100).lean();
      for (const u of activeUsers) {
        await evaluateUpcomingRemindersForUser(u._id.toString());
      }
    } catch (err) {
      logger.warn('Background job sweep error', {
        reason: err instanceof Error ? err.message : 'unknown'
      });
    }
  }, 60_000);
}

export function stopBackgroundJobWorker(): void {
  if (workerTimer) {
    clearInterval(workerTimer);
    workerTimer = null;
  }
}
