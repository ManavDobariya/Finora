import { NextFunction, Request, Response, Router } from 'express';
import mongoose from 'mongoose';
import { requireAuth } from '../../middleware/auth';
import { sendSuccess } from '../../middleware/response';
import { validate } from '../../middleware/validate';
import { TransactionModel } from '../../models/Transaction.model';
import { IWallet, WalletModel } from '../../models/Wallet.model';
import { recordAuditEvent } from '../../services/audit.service';
import { Errors } from '../../utils/errors';
import {
  createWalletSchema,
  listWalletsQuerySchema,
  updateWalletSchema,
  walletIdParamsSchema
} from './wallets.validation';

export function serializeWallet(w: IWallet) {
  return {
    id: w._id.toString(),
    name: w.name,
    type: w.type,
    currency: w.currency,
    openingBalancePaise: w.openingBalancePaise,
    currentBalancePaise: w.currentBalancePaise,
    institutionLabel: w.institutionLabel || null,
    archivedAt: w.archivedAt,
    createdAt: w.createdAt,
    updatedAt: w.updatedAt
  };
}

export async function reconcileWalletBalance(userId: string, walletId: string) {
  const wallet = await WalletModel.findOne({ _id: walletId, userId });
  if (!wallet) throw Errors.notFound('Wallet not found');

  const agg = await TransactionModel.aggregate([
    {
      $match: {
        userId: new mongoose.Types.ObjectId(userId),
        walletId: new mongoose.Types.ObjectId(walletId),
        status: 'posted'
      }
    },
    {
      $group: {
        _id: '$type',
        total: { $sum: '$amountPaise' }
      }
    }
  ]);

  let delta = 0;
  for (const row of agg) {
    if (row._id === 'income' || row._id === 'transfer_in' || row._id === 'opening_adjustment') {
      delta += row.total;
    } else if (row._id === 'expense' || row._id === 'transfer_out') {
      delta -= row.total;
    }
  }

  const expectedBalancePaise = wallet.openingBalancePaise + delta;
  const discrepancyPaise = expectedBalancePaise - wallet.currentBalancePaise;
  if (discrepancyPaise !== 0) {
    wallet.currentBalancePaise = expectedBalancePaise;
    await wallet.save();
  }

  return {
    wallet: serializeWallet(wallet),
    expectedBalancePaise,
    discrepancyPaise
  };
}

export const walletsRouter = Router();
walletsRouter.use(requireAuth);

walletsRouter.get(
  '/',
  validate({ query: listWalletsQuerySchema }),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const includeArchived = Boolean((req.query as unknown as { includeArchived?: boolean }).includeArchived);
      const filter: Record<string, unknown> = { userId: req.auth!.userId };
      if (!includeArchived) {
        filter.archivedAt = null;
      }

      const wallets = await WalletModel.find(filter).sort({ createdAt: 1 });
      const totalTrackedBalancePaise = wallets
        .filter((w) => !w.archivedAt)
        .reduce((sum, w) => sum + w.currentBalancePaise, 0);

      sendSuccess(res, req, {
        wallets: wallets.map(serializeWallet),
        totalTrackedBalancePaise,
        currency: 'INR',
        bankVerified: false
      });
    } catch (err) {
      next(err);
    }
  }
);

walletsRouter.post(
  '/',
  validate({ body: createWalletSchema }),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const { name, type, currency, openingBalancePaise, institutionLabel } = req.body;
      const wallet = await WalletModel.create({
        userId: req.auth!.userId,
        name,
        type,
        currency,
        openingBalancePaise,
        currentBalancePaise: openingBalancePaise,
        institutionLabel
      });

      await recordAuditEvent({
        userId: req.auth!.userId,
        action: 'wallet.created',
        resourceType: 'wallet',
        resourceId: wallet._id.toString(),
        requestId: req.requestId,
        ip: req.ip,
        metadata: { type, openingBalancePaise }
      });

      sendSuccess(res, req, { wallet: serializeWallet(wallet) }, 201);
    } catch (err) {
      next(err);
    }
  }
);

walletsRouter.get(
  '/:walletId',
  validate({ params: walletIdParamsSchema }),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const wallet = await WalletModel.findOne({
        _id: req.params.walletId,
        userId: req.auth!.userId
      });
      if (!wallet) throw Errors.notFound('Wallet not found');
      sendSuccess(res, req, { wallet: serializeWallet(wallet) });
    } catch (err) {
      next(err);
    }
  }
);

walletsRouter.patch(
  '/:walletId',
  validate({ params: walletIdParamsSchema, body: updateWalletSchema }),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const wallet = await WalletModel.findOne({
        _id: req.params.walletId,
        userId: req.auth!.userId
      });
      if (!wallet) throw Errors.notFound('Wallet not found');

      if (req.body.name !== undefined) wallet.name = req.body.name;
      if (req.body.type !== undefined) wallet.type = req.body.type;
      if (req.body.institutionLabel !== undefined) {
        wallet.institutionLabel = req.body.institutionLabel;
      }
      await wallet.save();

      await recordAuditEvent({
        userId: req.auth!.userId,
        action: 'wallet.updated',
        resourceType: 'wallet',
        resourceId: wallet._id.toString(),
        requestId: req.requestId,
        ip: req.ip
      });

      sendSuccess(res, req, { wallet: serializeWallet(wallet) });
    } catch (err) {
      next(err);
    }
  }
);

walletsRouter.post(
  '/:walletId/archive',
  validate({ params: walletIdParamsSchema }),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const wallet = await WalletModel.findOne({
        _id: req.params.walletId,
        userId: req.auth!.userId
      });
      if (!wallet) throw Errors.notFound('Wallet not found');

      wallet.archivedAt = wallet.archivedAt ? null : new Date();
      await wallet.save();

      await recordAuditEvent({
        userId: req.auth!.userId,
        action: wallet.archivedAt ? 'wallet.archived' : 'wallet.unarchived',
        resourceType: 'wallet',
        resourceId: wallet._id.toString(),
        requestId: req.requestId,
        ip: req.ip
      });

      sendSuccess(res, req, { wallet: serializeWallet(wallet) });
    } catch (err) {
      next(err);
    }
  }
);

walletsRouter.post(
  '/:walletId/reconcile',
  validate({ params: walletIdParamsSchema }),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const result = await reconcileWalletBalance(req.auth!.userId, String(req.params.walletId));
      sendSuccess(res, req, result);
    } catch (err) {
      next(err);
    }
  }
);
