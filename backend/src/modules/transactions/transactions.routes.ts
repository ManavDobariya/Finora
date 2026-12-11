import { NextFunction, Request, Response, Router } from 'express';
import { requireAuth } from '../../middleware/auth';
import { sendSuccess } from '../../middleware/response';
import { validate } from '../../middleware/validate';
import { CategoryModel } from '../../models/Category.model';
import { TransactionModel } from '../../models/Transaction.model';
import { WalletModel } from '../../models/Wallet.model';
import { recordAuditEvent } from '../../services/audit.service';
import { Errors } from '../../utils/errors';
import {
  createTransactionForUser,
  listTransactionsForUser,
  serializeTransaction,
  voidTransactionForUser
} from './transactions.service';
import {
  createTransactionSchema,
  listTransactionsQuerySchema,
  transactionIdParamsSchema,
  updateTransactionSchema,
  voidTransactionSchema
} from './transactions.validation';

export const transactionsRouter = Router();
transactionsRouter.use(requireAuth);

transactionsRouter.get(
  '/',
  validate({ query: listTransactionsQuerySchema }),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const result = await listTransactionsForUser(
        req.auth!.userId,
        req.query as unknown as Parameters<typeof listTransactionsForUser>[1]
      );
      sendSuccess(res, req, result);
    } catch (err) {
      next(err);
    }
  }
);

transactionsRouter.post(
  '/',
  validate({ body: createTransactionSchema }),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const idempotencyKey = req.header('Idempotency-Key')?.trim() || undefined;
      const result = await createTransactionForUser(req.auth!.userId, req.body, {
        requestId: req.requestId,
        ip: req.ip,
        idempotencyKey
      });
      sendSuccess(
        res,
        req,
        { transaction: result.transaction, idempotentReplay: result.idempotentReplay },
        result.idempotentReplay ? 200 : 201
      );
    } catch (err) {
      next(err);
    }
  }
);

transactionsRouter.get(
  '/:transactionId',
  validate({ params: transactionIdParamsSchema }),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const tx = await TransactionModel.findOne({
        _id: req.params.transactionId,
        userId: req.auth!.userId
      });
      if (!tx) throw Errors.notFound('Transaction not found');

      const [wallet, category] = await Promise.all([
        WalletModel.findOne({ _id: tx.walletId, userId: req.auth!.userId }).select('name').lean(),
        tx.categoryId
          ? CategoryModel.findById(tx.categoryId).select('name color icon').lean()
          : null
      ]);

      sendSuccess(res, req, {
        transaction: {
          ...serializeTransaction(tx),
          walletName: wallet?.name || 'Wallet',
          categoryName: category?.name || (tx.transferId ? 'Transfer' : 'Uncategorized'),
          categoryColor: category?.color || '#71809B',
          categoryIcon: category?.icon || 'repeat'
        }
      });
    } catch (err) {
      next(err);
    }
  }
);

transactionsRouter.patch(
  '/:transactionId',
  validate({ params: transactionIdParamsSchema, body: updateTransactionSchema }),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const tx = await TransactionModel.findOne({
        _id: req.params.transactionId,
        userId: req.auth!.userId
      });
      if (!tx) throw Errors.notFound('Transaction not found');
      if (tx.status === 'voided') {
        throw Errors.semantic('Voided transactions cannot be edited');
      }

      if (req.body.categoryId !== undefined) {
        if (tx.transferId) throw Errors.semantic('Transfers cannot have a category');
        const cat = await CategoryModel.findOne({
          _id: req.body.categoryId,
          isArchived: false,
          $or: [{ scope: 'system' }, { scope: 'user', userId: req.auth!.userId }]
        });
        if (!cat || cat.type !== tx.type) {
          throw Errors.semantic('Invalid category for this transaction type');
        }
        tx.categoryId = cat._id;
      }

      if (req.body.merchant !== undefined) tx.merchant = req.body.merchant;
      if (req.body.description !== undefined) tx.description = req.body.description;
      if (req.body.notes !== undefined) tx.notes = req.body.notes;
      if (req.body.occurredAt !== undefined) {
        tx.occurredAt = new Date(req.body.occurredAt);
      }

      await tx.save();

      await recordAuditEvent({
        userId: req.auth!.userId,
        action: 'transaction.updated',
        resourceType: 'transaction',
        resourceId: tx._id.toString(),
        requestId: req.requestId,
        ip: req.ip
      });

      sendSuccess(res, req, { transaction: serializeTransaction(tx) });
    } catch (err) {
      next(err);
    }
  }
);

transactionsRouter.post(
  '/:transactionId/void',
  validate({ params: transactionIdParamsSchema, body: voidTransactionSchema }),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const tx = await voidTransactionForUser(
        req.auth!.userId,
        String(req.params.transactionId),
        req.body.reason,
        { requestId: req.requestId, ip: req.ip }
      );
      sendSuccess(res, req, { transaction: tx });
    } catch (err) {
      next(err);
    }
  }
);
