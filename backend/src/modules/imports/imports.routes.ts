import { parse } from 'csv-parse/sync';
import { NextFunction, Request, Response, Router } from 'express';
import fs from 'fs/promises';
import multer from 'multer';
import path from 'path';
import { z } from 'zod';
import { env } from '../../config/env';
import { requireAuth } from '../../middleware/auth';
import { sendSuccess } from '../../middleware/response';
import { validate } from '../../middleware/validate';
import { CategoryModel } from '../../models/Category.model';
import { IColumnMapping, ImportModel } from '../../models/Import.model';
import { ImportRowModel } from '../../models/ImportRow.model';
import { TransactionModel } from '../../models/Transaction.model';
import { WalletModel } from '../../models/Wallet.model';
import { recordAuditEvent } from '../../services/audit.service';
import { generateRandomStorageKey, sha256 } from '../../utils/crypto';
import { Errors } from '../../utils/errors';
import { parseDecimalRupeesToPaise } from '../../utils/money';
import { createNotificationIdempotent } from '../notifications/notifications.service';
import { createTransactionForUser } from '../transactions/transactions.service';

const MAX_CSV_BYTES = 2 * 1024 * 1024; // 2 MB
const MAX_CSV_ROWS = 1000;

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: MAX_CSV_BYTES }
});

const importIdParams = z.object({
  importId: z.string().regex(/^[0-9a-fA-F]{24}$/, 'Invalid importId')
});

const previewSchema = z.object({
  mapping: z
    .object({
      date: z.string().min(1),
      description: z.string().min(1),
      debit: z.string().optional(),
      credit: z.string().optional(),
      amount: z.string().optional(),
      type: z.string().optional(),
      reference: z.string().optional(),
      balance: z.string().optional()
    })
    .optional()
});

const commitSchema = z.object({
  selectedRowIds: z.array(z.string().regex(/^[0-9a-fA-F]{24}$/)).min(1, 'Select at least one row to import'),
  defaultExpenseCategoryId: z.string().regex(/^[0-9a-fA-F]{24}$/),
  defaultIncomeCategoryId: z.string().regex(/^[0-9a-fA-F]{24}$/)
});

function sanitizeTextCell(val: unknown): string {
  return String(val ?? '')
    .replace(/[\r\n\t]+/g, ' ')
    .trim()
    .slice(0, 200);
}

function parseFlexibleDate(raw: string): Date | null {
  const s = raw.trim();
  if (!s) return null;
  // DD/MM/YYYY or DD-MM-YYYY
  const dmy = s.match(/^(\d{1,2})[\/\-](\d{1,2})[\/\-](\d{4})$/);
  if (dmy) {
    const day = Number(dmy[1]);
    const month = Number(dmy[2]);
    const year = Number(dmy[3]);
    if (month >= 1 && month <= 12 && day >= 1 && day <= 31) {
      // Treat as Asia/Kolkata noon UTC to prevent date shifts
      return new Date(Date.UTC(year, month - 1, day, 6, 30, 0));
    }
    return null;
  }
  const iso = new Date(s);
  if (!Number.isNaN(iso.getTime())) return iso;
  return null;
}

function guessMapping(headers: string[]): IColumnMapping {
  const find = (patterns: RegExp[]) =>
    headers.find((h) => patterns.some((p) => p.test(h.toLowerCase()))) || '';
  return {
    date: find([/date/, /txn.*dt/, /posted/]) || headers[0] || 'date',
    description: find([/desc/, /narration/, /particular/, /merchant/, /memo/]) || headers[1] || 'description',
    debit: find([/debit/, /withdrawal/, /dr$/]),
    credit: find([/credit/, /deposit/, /cr$/]),
    amount: find([/^amount$/, /amt/, /value/]),
    type: find([/^type$/, /dr\/cr/]),
    reference: find([/ref/, /utr/, /cheque/]),
    balance: find([/bal/])
  };
}

function importsDir(): string {
  return path.resolve(process.cwd(), env.UPLOAD_DIR, 'imports');
}

export const importsRouter = Router();
importsRouter.use(requireAuth);

importsRouter.get('/', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const imports = await ImportModel.find({ userId: req.auth!.userId })
      .sort({ createdAt: -1 })
      .limit(20);
    sendSuccess(res, req, {
      imports: imports.map((imp) => ({
        id: imp._id.toString(),
        walletId: imp.walletId.toString(),
        filename: imp.filename,
        status: imp.status,
        headers: imp.headers,
        columnMapping: imp.columnMapping,
        totalRows: imp.totalRows,
        validRows: imp.validRows,
        invalidRows: imp.invalidRows,
        duplicateRows: imp.duplicateRows,
        committedCount: imp.committedCount,
        skippedCount: imp.skippedCount,
        failedCount: imp.failedCount,
        createdAt: imp.createdAt
      }))
    });
  } catch (err) {
    next(err);
  }
});

importsRouter.post(
  '/',
  upload.single('file'),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const walletId = String(req.body.walletId || '').trim();
      if (!/^[0-9a-fA-F]{24}$/.test(walletId)) {
        throw Errors.validation('Valid walletId is required for CSV import');
      }
      if (!req.file) {
        throw Errors.validation('CSV file is required (field: file)');
      }

      const wallet = await WalletModel.findOne({
        _id: walletId,
        userId: req.auth!.userId,
        archivedAt: null
      });
      if (!wallet) throw Errors.notFound('Active wallet not found');

      const text = req.file.buffer.toString('utf8');
      if (text.includes('\0')) {
        throw Errors.semantic('Malformed CSV file: binary null bytes detected');
      }

      let records: Array<Record<string, string>>;
      try {
        records = parse(text, {
          columns: true,
          skip_empty_lines: true,
          trim: true,
          relax_column_count: true
        }) as Array<Record<string, string>>;
      } catch {
        throw Errors.semantic('Unable to parse CSV file. Verify delimiters and quoting.');
      }

      if (records.length === 0) {
        throw Errors.semantic('CSV file contains no data rows');
      }
      if (records.length > MAX_CSV_ROWS) {
        throw Errors.semantic(`CSV exceeds maximum row limit of ${MAX_CSV_ROWS} rows`);
      }

      const headers = Object.keys(records[0] || {});
      const storageKey = generateRandomStorageKey('csv');
      await fs.mkdir(importsDir(), { recursive: true });
      await fs.writeFile(path.join(importsDir(), storageKey), req.file.buffer);

      const imp = await ImportModel.create({
        userId: req.auth!.userId,
        walletId: wallet._id,
        filename: req.file.originalname.slice(0, 180),
        storageKey,
        sizeBytes: req.file.size,
        status: 'uploaded',
        headers,
        columnMapping: guessMapping(headers),
        totalRows: records.length
      });

      sendSuccess(
        res,
        req,
        {
          importJob: {
            id: imp._id.toString(),
            walletId: imp.walletId.toString(),
            filename: imp.filename,
            status: imp.status,
            headers: imp.headers,
            columnMapping: imp.columnMapping,
            totalRows: imp.totalRows
          }
        },
        201
      );
    } catch (err) {
      next(err);
    }
  }
);

importsRouter.post(
  '/:importId/preview',
  validate({ params: importIdParams, body: previewSchema }),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const imp = await ImportModel.findOne({
        _id: req.params.importId,
        userId: req.auth!.userId
      });
      if (!imp) throw Errors.notFound('Import job not found');
      if (imp.status === 'completed') {
        throw Errors.conflict('Import job has already been committed');
      }

      const mapping: IColumnMapping = req.body.mapping || imp.columnMapping || guessMapping(imp.headers);
      imp.columnMapping = mapping;
      imp.status = 'parsing';
      await imp.save();

      const rawCsv = await fs.readFile(path.join(importsDir(), path.basename(imp.storageKey)), 'utf8');
      const records = parse(rawCsv, {
        columns: true,
        skip_empty_lines: true,
        trim: true,
        relax_column_count: true
      }) as Array<Record<string, string>>;

      await ImportRowModel.deleteMany({ importId: imp._id, userId: req.auth!.userId });

      // Existing transaction fingerprints for duplicate detection
      const existingTx = await TransactionModel.find({
        userId: req.auth!.userId,
        walletId: imp.walletId,
        status: 'posted'
      })
        .select('occurredAt amountPaise type description merchant')
        .limit(500)
        .lean();

      const existingFingerprints = new Set(
        existingTx.map((t) =>
          sha256(
            `${imp.walletId.toString()}|${t.occurredAt.toISOString().slice(0, 10)}|${t.type}|${
              t.amountPaise
            }|${(t.description || t.merchant).toLowerCase().trim()}`
          )
        )
      );

      let validCount = 0;
      let invalidCount = 0;
      let duplicateCount = 0;
      const seenBatchFingerprints = new Set<string>();

      const rowsToInsert = records.map((row, idx) => {
        const rawDate = sanitizeTextCell(row[mapping.date]);
        const rawDesc = sanitizeTextCell(row[mapping.description]);
        const rawRef = mapping.reference ? sanitizeTextCell(row[mapping.reference]) : '';
        const rawBal = mapping.balance ? sanitizeTextCell(row[mapping.balance]) : '';

        const errors: string[] = [];
        const occurredAt = parseFlexibleDate(rawDate);
        if (!occurredAt) errors.push('Invalid or ambiguous date');

        let txType: 'expense' | 'income' | null = null;
        let amountPaise: number | null = null;

        const debitVal = mapping.debit ? parseDecimalRupeesToPaise(String(row[mapping.debit] || '')) : null;
        const creditVal = mapping.credit
          ? parseDecimalRupeesToPaise(String(row[mapping.credit] || ''))
          : null;

        if (debitVal && debitVal > 0 && (!creditVal || creditVal === 0)) {
          txType = 'expense';
          amountPaise = debitVal;
        } else if (creditVal && creditVal > 0 && (!debitVal || debitVal === 0)) {
          txType = 'income';
          amountPaise = creditVal;
        } else if (mapping.amount) {
          const amtVal = parseDecimalRupeesToPaise(String(row[mapping.amount] || ''));
          const typeCell = mapping.type ? String(row[mapping.type] || '').toLowerCase() : '';
          if (amtVal !== null && amtVal !== 0) {
            if (amtVal < 0 || typeCell.includes('dr') || typeCell.includes('debit') || typeCell.includes('expense')) {
              txType = 'expense';
              amountPaise = Math.abs(amtVal);
            } else if (typeCell.includes('cr') || typeCell.includes('credit') || typeCell.includes('income')) {
              txType = 'income';
              amountPaise = Math.abs(amtVal);
            } else {
              txType = amtVal < 0 ? 'expense' : 'income';
              amountPaise = Math.abs(amtVal);
            }
          }
        }

        if (!txType || !amountPaise || amountPaise <= 0) {
          errors.push('Missing or invalid debit/credit amount');
        }
        if (!rawDesc) {
          errors.push('Description is empty');
        }

        const dateKey = occurredAt ? occurredAt.toISOString().slice(0, 10) : 'invalid';
        const fingerprint = sha256(
          `${imp.walletId.toString()}|${dateKey}|${txType || 'none'}|${amountPaise || 0}|${rawDesc
            .toLowerCase()
            .trim()}`
        );

        let validationStatus: 'valid' | 'invalid' | 'possible_duplicate' = 'valid';
        if (errors.length > 0) {
          validationStatus = 'invalid';
          invalidCount++;
        } else if (existingFingerprints.has(fingerprint) || seenBatchFingerprints.has(fingerprint)) {
          validationStatus = 'possible_duplicate';
          duplicateCount++;
        } else {
          validCount++;
        }

        seenBatchFingerprints.add(fingerprint);

        return {
          importId: imp._id,
          userId: imp.userId,
          rowIndex: idx + 1,
          rawPreview: row,
          normalized: {
            occurredAt,
            type: txType,
            amountPaise,
            merchant: rawDesc.slice(0, 80),
            description: rawDesc,
            reference: rawRef,
            statementBalancePaise: rawBal ? parseDecimalRupeesToPaise(rawBal) : null,
            suggestedCategoryId: null
          },
          fingerprint,
          validationStatus,
          validationErrors: errors,
          selected: validationStatus === 'valid',
          commitOutcome: 'pending'
        };
      });

      const insertedRows = await ImportRowModel.insertMany(rowsToInsert);

      imp.status = 'awaiting_confirmation';
      imp.validRows = validCount;
      imp.invalidRows = invalidCount;
      imp.duplicateRows = duplicateCount;
      await imp.save();

      sendSuccess(res, req, {
        importJob: {
          id: imp._id.toString(),
          status: imp.status,
          columnMapping: imp.columnMapping,
          totalRows: imp.totalRows,
          validRows: imp.validRows,
          invalidRows: imp.invalidRows,
          duplicateRows: imp.duplicateRows
        },
        rows: insertedRows.map((r) => ({
          id: r._id.toString(),
          rowIndex: r.rowIndex,
          normalized: r.normalized,
          validationStatus: r.validationStatus,
          validationErrors: r.validationErrors,
          selected: r.selected,
          commitOutcome: r.commitOutcome
        }))
      });
    } catch (err) {
      next(err);
    }
  }
);

importsRouter.post(
  '/:importId/commit',
  validate({ params: importIdParams, body: commitSchema }),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const userId = req.auth!.userId;
      const idempotencyKey = req.header('Idempotency-Key')?.trim() || undefined;

      const imp = await ImportModel.findOne({ _id: req.params.importId, userId });
      if (!imp) throw Errors.notFound('Import job not found');

      if (imp.status === 'completed' || (idempotencyKey && imp.idempotencyKey === idempotencyKey)) {
        sendSuccess(res, req, {
          importJob: {
            id: imp._id.toString(),
            status: imp.status,
            committedCount: imp.committedCount,
            skippedCount: imp.skippedCount,
            failedCount: imp.failedCount
          },
          idempotentReplay: true
        });
        return;
      }

      if (imp.status !== 'awaiting_confirmation' && imp.status !== 'preview_ready') {
        throw Errors.semantic('Import must be previewed before committing');
      }

      const [expCat, incCat] = await Promise.all([
        CategoryModel.findOne({
          _id: req.body.defaultExpenseCategoryId,
          type: 'expense',
          $or: [{ scope: 'system' }, { scope: 'user', userId }]
        }),
        CategoryModel.findOne({
          _id: req.body.defaultIncomeCategoryId,
          type: 'income',
          $or: [{ scope: 'system' }, { scope: 'user', userId }]
        })
      ]);
      if (!expCat || !incCat) {
        throw Errors.semantic('Valid default expense and income categories are required');
      }

      imp.status = 'committing';
      if (idempotencyKey) imp.idempotencyKey = idempotencyKey;
      await imp.save();

      const selectedSet = new Set<string>(req.body.selectedRowIds);
      const rows = await ImportRowModel.find({ importId: imp._id, userId }).sort({ rowIndex: 1 });

      let committedCount = 0;
      let skippedCount = 0;
      let failedCount = 0;

      for (const row of rows) {
        if (!selectedSet.has(row._id.toString())) {
          row.commitOutcome = 'skipped';
          skippedCount++;
          await row.save();
          continue;
        }

        if (
          row.validationStatus === 'invalid' ||
          !row.normalized.type ||
          !row.normalized.amountPaise ||
          !row.normalized.occurredAt
        ) {
          row.commitOutcome = 'failed';
          failedCount++;
          await row.save();
          continue;
        }

        try {
          const catId =
            row.normalized.type === 'expense' ? expCat._id.toString() : incCat._id.toString();
          const { transaction } = await createTransactionForUser(
            userId,
            {
              walletId: imp.walletId.toString(),
              type: row.normalized.type,
              amountPaise: row.normalized.amountPaise,
              currency: 'INR',
              categoryId: catId,
              merchant: row.normalized.merchant,
              description: row.normalized.description,
              occurredAt: row.normalized.occurredAt.toISOString(),
              source: 'csv'
            },
            {
              requestId: req.requestId,
              ip: req.ip,
              idempotencyKey: `csv-${imp._id.toString()}-row-${row.rowIndex}`
            }
          );
          row.commitOutcome = 'imported';
          row.transactionId = transaction.id as unknown as typeof row.transactionId;
          committedCount++;
        } catch {
          row.commitOutcome = 'failed';
          failedCount++;
        }
        await row.save();
      }

      imp.status = 'completed';
      imp.committedCount = committedCount;
      imp.skippedCount = skippedCount;
      imp.failedCount = failedCount;
      await imp.save();

      await createNotificationIdempotent({
        userId,
        eventKey: `import:${imp._id.toString()}:completed`,
        type: 'import_completed',
        severity: failedCount > 0 ? 'warning' : 'success',
        title: `CSV Import Complete: ${imp.filename}`,
        message: `Imported ${committedCount} rows, skipped ${skippedCount}, failed ${failedCount}.`,
        actionUrl: '/app/transactions',
        resourceType: 'import',
        resourceId: imp._id.toString()
      });

      await recordAuditEvent({
        userId,
        action: 'import.committed',
        resourceType: 'import',
        resourceId: imp._id.toString(),
        requestId: req.requestId,
        ip: req.ip,
        metadata: { committedCount, skippedCount, failedCount }
      });

      sendSuccess(res, req, {
        importJob: {
          id: imp._id.toString(),
          status: imp.status,
          committedCount,
          skippedCount,
          failedCount
        },
        idempotentReplay: false
      });
    } catch (err) {
      next(err);
    }
  }
);
