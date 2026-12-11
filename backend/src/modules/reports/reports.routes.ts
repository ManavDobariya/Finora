import { NextFunction, Request, Response, Router } from 'express';
import fs from 'fs/promises';
import path from 'path';
import { z } from 'zod';
import { env } from '../../config/env';
import { requireAuth } from '../../middleware/auth';
import { sendSuccess } from '../../middleware/response';
import { validate } from '../../middleware/validate';
import { CategoryModel } from '../../models/Category.model';
import { ReportModel } from '../../models/Report.model';
import { TransactionModel } from '../../models/Transaction.model';
import { WalletModel } from '../../models/Wallet.model';
import { generateRandomStorageKey, sha256 } from '../../utils/crypto';
import { PeriodPreset, resolveDateRange } from '../../utils/dates';
import { Errors } from '../../utils/errors';

const generateReportSchema = z.object({
  type: z.enum(['transactions_csv', 'monthly_summary_csv']).default('transactions_csv'),
  preset: z
    .enum(['this_month', 'last_month', 'last_3_months', 'this_week', 'this_year'])
    .default('this_month'),
  from: z.string().optional(),
  to: z.string().optional()
});

const reportIdParams = z.object({
  reportId: z.string().regex(/^[0-9a-fA-F]{24}$/, 'Invalid reportId')
});

// Prevent spreadsheet formula injection (PDF 04 & PDF 06)
export function escapeCsvCell(raw: unknown): string {
  let s = String(raw ?? '').replace(/\r?\n/g, ' ');
  if (/^[=+\-@\t\r]/.test(s)) {
    s = `'${s}`;
  }
  if (s.includes('"') || s.includes(',')) {
    return `"${s.replace(/"/g, '""')}"`;
  }
  return s;
}

function reportsDir(): string {
  return path.resolve(process.cwd(), env.UPLOAD_DIR, 'reports');
}

export const reportsRouter = Router();
reportsRouter.use(requireAuth);

reportsRouter.get('/', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const reports = await ReportModel.find({ userId: req.auth!.userId })
      .sort({ createdAt: -1 })
      .limit(20);
    sendSuccess(res, req, {
      reports: reports.map((r) => ({
        id: r._id.toString(),
        type: r.type,
        filename: r.filename,
        status: r.status,
        checksum: r.checksum,
        expiresAt: r.expiresAt,
        createdAt: r.createdAt
      }))
    });
  } catch (err) {
    next(err);
  }
});

reportsRouter.post(
  '/',
  validate({ body: generateReportSchema }),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const userId = req.auth!.userId;
      const range = resolveDateRange(req.body.from, req.body.to, req.body.preset as PeriodPreset);

      const [transactions, wallets, categories] = await Promise.all([
        TransactionModel.find({
          userId,
          occurredAt: { $gte: range.from, $lte: range.to }
        })
          .sort({ occurredAt: -1 })
          .lean(),
        WalletModel.find({ userId }).select('name').lean(),
        CategoryModel.find({
          $or: [{ scope: 'system' }, { scope: 'user', userId }]
        })
          .select('name')
          .lean()
      ]);

      const walletMap = new Map(wallets.map((w) => [w._id.toString(), w.name]));
      const catMap = new Map(categories.map((c) => [c._id.toString(), c.name]));

      const lines: string[] = [
        ['Date (IST)', 'Type', 'Status', 'Wallet', 'Category', 'Merchant', 'Description', 'Amount (INR)', 'Amount (Paise)', 'Source']
          .map(escapeCsvCell)
          .join(',')
      ];

      for (const tx of transactions) {
        const istDate = new Date(tx.occurredAt.getTime() + 5.5 * 60 * 60 * 1000)
          .toISOString()
          .slice(0, 19)
          .replace('T', ' ');
        lines.push(
          [
            istDate,
            tx.type,
            tx.status,
            walletMap.get(tx.walletId.toString()) || 'Wallet',
            tx.categoryId ? catMap.get(tx.categoryId.toString()) || 'Category' : 'Transfer',
            tx.merchant,
            tx.description,
            (tx.amountPaise / 100).toFixed(2),
            tx.amountPaise,
            tx.source
          ]
            .map(escapeCsvCell)
            .join(',')
        );
      }

      const csvContent = lines.join('\n');
      const storageKey = generateRandomStorageKey('csv');
      await fs.mkdir(reportsDir(), { recursive: true });
      await fs.writeFile(path.join(reportsDir(), storageKey), csvContent, 'utf8');

      const filename = `finora-report-${range.fromIsoDate}-to-${range.toIsoDate}.csv`;
      const report = await ReportModel.create({
        userId,
        type: req.body.type,
        params: { from: range.fromIsoDate, to: range.toIsoDate },
        status: 'ready',
        storageKey,
        filename,
        checksum: sha256(csvContent),
        expiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000)
      });

      sendSuccess(
        res,
        req,
        {
          report: {
            id: report._id.toString(),
            type: report.type,
            filename: report.filename,
            status: report.status,
            checksum: report.checksum,
            expiresAt: report.expiresAt
          }
        },
        201
      );
    } catch (err) {
      next(err);
    }
  }
);

reportsRouter.get(
  '/:reportId/download',
  validate({ params: reportIdParams }),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const report = await ReportModel.findOne({
        _id: req.params.reportId,
        userId: req.auth!.userId
      });
      if (!report || !report.storageKey) throw Errors.notFound('Report not found');

      const filePath = path.join(reportsDir(), path.basename(report.storageKey));
      res.setHeader('Content-Type', 'text/csv; charset=utf-8');
      res.setHeader('Content-Disposition', `attachment; filename="${report.filename}"`);
      res.sendFile(filePath);
    } catch (err) {
      next(err);
    }
  }
);
