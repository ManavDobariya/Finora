import { NextFunction, Request, Response, Router } from 'express';
import mongoose from 'mongoose';
import { z } from 'zod';
import { isTransactionsSupported } from '../../config/db';
import { requireAuth } from '../../middleware/auth';
import { sendSuccess } from '../../middleware/response';
import { validate } from '../../middleware/validate';
import { TransactionModel } from '../../models/Transaction.model';
import { ITransfer, TransferModel } from '../../models/Transfer.model';
import { WalletModel } from '../../models/Wallet.model';
import { recordAuditEvent } from '../../services/audit.service';
import { Errors } from '../../utils/errors';

const objectIdRegex = /^[0-9a-fA-F]{24}$/;

const createTransferSchema = z.object({
  fromWalletId: z.string().regex(objectIdRegex, 'Invalid fromWalletId'),
  toWalletId: z.string().regex(objectIdRegex, 'Invalid toWalletId'),
  amountPaise: z
    .number()
    .int('amountPaise must be a positive integer')
    .positive('amountPaise must be greater than zero')
    .refine(Number.isSafeInteger, 'Unsafe integer value'),
  currency: z.literal('INR').default('INR'),
  note: z.string().trim().max(240).default(''),
  occurredAt: z.string().datetime({ offset: true }).or(z.string().datetime()).optional()
});

const transferIdParamsSchema = z.object({
  transferId: z.string().regex(objectIdRegex, 'Invalid transferId')
});

function serializeTransfer(t: ITransfer) {
  return {
    id: t._id.toString(),
    fromWalletId: t.fromWalletId.toString(),
    toWalletId: t.toWalletId.toString(),
    amountPaise: t.amountPaise,
    currency: t.currency,
    debitTransactionId: t.debitTransactionId ? t.debitTransactionId.toString() : null,
    creditTransactionId: t.creditTransactionId ? t.creditTransactionId.toString() : null,
    note: t.note,
    occurredAt: t.occurredAt,
    status: t.status,
    createdAt: t.createdAt
  };
}

export const transfersRouter = Router();
transfersRouter.use(requireAuth);

transfersRouter.post(
  '/',
  validate({ body: createTransferSchema }),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const userId = req.auth!.userId;
      const idempotencyKey = req.header('Idempotency-Key')?.trim() || undefined;
      const { fromWalletId, toWalletId, amountPaise, currency, note } = req.body;
      const occurredAt = req.body.occurredAt ? new Date(req.body.occurredAt) : new Date();

      if (fromWalletId === toWalletId) {
        throw Errors.semantic('Source and destination wallets must be different');
      }

      if (idempotencyKey) {
        const existing = await TransferModel.findOne({ userId, idempotencyKey });
        if (existing) {
          sendSuccess(
            res,
            req,
            { transfer: serializeTransfer(existing), idempotentReplay: true },
            200
          );
          return;
        }
      }

      const [fromWallet, toWallet] = await Promise.all([
        WalletModel.findOne({ _id: fromWalletId, userId, archivedAt: null }),
        WalletModel.findOne({ _id: toWalletId, userId, archivedAt: null })
      ]);

      if (!fromWallet || !toWallet) {
        throw Errors.notFound('Both source and destination wallets must be active and owned by you');
      }

      let completedTransfer: ITransfer;

      if (isTransactionsSupported()) {
        const session = await mongoose.startSession();
        try {
          let txResult!: ITransfer;
          await session.withTransaction(async () => {
            const debited = await WalletModel.findOneAndUpdate(
              {
                _id: fromWallet._id,
                userId,
                archivedAt: null,
                currentBalancePaise: { $gte: amountPaise }
              },
              { $inc: { currentBalancePaise: -amountPaise } },
              { new: true, session }
            );
            if (!debited) {
              throw Errors.semantic('Insufficient balance in source wallet');
            }

            await WalletModel.updateOne(
              { _id: toWallet._id, userId, archivedAt: null },
              { $inc: { currentBalancePaise: amountPaise } },
              { session }
            );

            const [transferDoc] = await TransferModel.create(
              [
                {
                  userId,
                  fromWalletId: fromWallet._id,
                  toWalletId: toWallet._id,
                  amountPaise,
                  currency,
                  note,
                  occurredAt,
                  status: 'pending',
                  ...(idempotencyKey ? { idempotencyKey } : {})
                }
              ],
              { session }
            );

            const [debitTx] = await TransactionModel.create(
              [
                {
                  userId,
                  walletId: fromWallet._id,
                  type: 'transfer_out',
                  amountPaise,
                  currency,
                  categoryId: null,
                  merchant: `Transfer to ${toWallet.name}`,
                  description: note || `Transfer to ${toWallet.name}`,
                  occurredAt,
                  sourceTimezone: 'Asia/Kolkata',
                  source: 'transfer',
                  status: 'posted',
                  transferId: transferDoc._id
                }
              ],
              { session }
            );

            const [creditTx] = await TransactionModel.create(
              [
                {
                  userId,
                  walletId: toWallet._id,
                  type: 'transfer_in',
                  amountPaise,
                  currency,
                  categoryId: null,
                  merchant: `Transfer from ${fromWallet.name}`,
                  description: note || `Transfer from ${fromWallet.name}`,
                  occurredAt,
                  sourceTimezone: 'Asia/Kolkata',
                  source: 'transfer',
                  status: 'posted',
                  transferId: transferDoc._id
                }
              ],
              { session }
            );

            transferDoc.debitTransactionId = debitTx._id;
            transferDoc.creditTransactionId = creditTx._id;
            transferDoc.status = 'completed';
            await transferDoc.save({ session });
            txResult = transferDoc;
          });
          completedTransfer = txResult;
        } finally {
          await session.endSession();
        }
      } else {
        // Recoverable state machine fallback for standalone MongoDB without replica set (PDF 01)
        const transferDoc = await TransferModel.create({
          userId,
          fromWalletId: fromWallet._id,
          toWalletId: toWallet._id,
          amountPaise,
          currency,
          note,
          occurredAt,
          status: 'pending',
          ...(idempotencyKey ? { idempotencyKey } : {})
        });

        const debited = await WalletModel.findOneAndUpdate(
          {
            _id: fromWallet._id,
            userId,
            archivedAt: null,
            currentBalancePaise: { $gte: amountPaise }
          },
          { $inc: { currentBalancePaise: -amountPaise } },
          { new: true }
        );

        if (!debited) {
          transferDoc.status = 'failed';
          transferDoc.failureReason = 'Insufficient balance in source wallet';
          await transferDoc.save();
          throw Errors.semantic('Insufficient balance in source wallet');
        }

        transferDoc.status = 'debit_applied';
        await transferDoc.save();

        try {
          const credited = await WalletModel.findOneAndUpdate(
            { _id: toWallet._id, userId, archivedAt: null },
            { $inc: { currentBalancePaise: amountPaise } },
            { new: true }
          );
          if (!credited) throw new Error('Destination wallet unavailable');

          const [debitTx, creditTx] = await Promise.all([
            TransactionModel.create({
              userId,
              walletId: fromWallet._id,
              type: 'transfer_out',
              amountPaise,
              currency,
              categoryId: null,
              merchant: `Transfer to ${toWallet.name}`,
              description: note || `Transfer to ${toWallet.name}`,
              occurredAt,
              sourceTimezone: 'Asia/Kolkata',
              source: 'transfer',
              status: 'posted',
              transferId: transferDoc._id
            }),
            TransactionModel.create({
              userId,
              walletId: toWallet._id,
              type: 'transfer_in',
              amountPaise,
              currency,
              categoryId: null,
              merchant: `Transfer from ${fromWallet.name}`,
              description: note || `Transfer from ${fromWallet.name}`,
              occurredAt,
              sourceTimezone: 'Asia/Kolkata',
              source: 'transfer',
              status: 'posted',
              transferId: transferDoc._id
            })
          ]);

          transferDoc.debitTransactionId = debitTx._id;
          transferDoc.creditTransactionId = creditTx._id;
          transferDoc.status = 'completed';
          await transferDoc.save();
          completedTransfer = transferDoc;
        } catch (err) {
          // Compensate debit if credit step fails
          await WalletModel.updateOne(
            { _id: fromWallet._id, userId },
            { $inc: { currentBalancePaise: amountPaise } }
          );
          transferDoc.status = 'reversed';
          transferDoc.failureReason = err instanceof Error ? err.message : 'Transfer credit failed';
          await transferDoc.save();
          throw err;
        }
      }

      await recordAuditEvent({
        userId,
        action: 'transfer.completed',
        resourceType: 'transfer',
        resourceId: completedTransfer._id.toString(),
        requestId: req.requestId,
        ip: req.ip,
        metadata: { fromWalletId, toWalletId, amountPaise }
      });

      sendSuccess(res, req, { transfer: serializeTransfer(completedTransfer), idempotentReplay: false }, 201);
    } catch (err) {
      next(err);
    }
  }
);

transfersRouter.get(
  '/:transferId',
  validate({ params: transferIdParamsSchema }),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const transfer = await TransferModel.findOne({
        _id: req.params.transferId,
        userId: req.auth!.userId
      });
      if (!transfer) throw Errors.notFound('Transfer not found');
      sendSuccess(res, req, { transfer: serializeTransfer(transfer) });
    } catch (err) {
      next(err);
    }
  }
);
