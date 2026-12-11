import { AuditLogModel } from '../models/AuditLog.model';
import { sha256 } from '../utils/crypto';
import { logger } from '../utils/logger';

interface AuditInput {
  userId?: string | null;
  actorId?: string | null;
  action: string;
  resourceType: string;
  resourceId?: string | null;
  requestId: string;
  ip?: string;
  metadata?: Record<string, unknown>;
}

export async function recordAuditEvent(input: AuditInput): Promise<void> {
  try {
    await AuditLogModel.create({
      userId: input.userId || null,
      actorId: input.actorId || input.userId || null,
      action: input.action,
      resourceType: input.resourceType,
      resourceId: input.resourceId || null,
      requestId: input.requestId,
      ipHash: input.ip ? sha256(input.ip) : '',
      metadata: input.metadata || {}
    });
  } catch (err) {
    logger.warn('Failed to persist audit event', {
      action: input.action,
      requestId: input.requestId,
      reason: err instanceof Error ? err.message : 'unknown'
    });
  }
}
