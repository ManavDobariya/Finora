import { z } from 'zod';

const objectIdRegex = /^[0-9a-fA-F]{24}$/;

export const transactionIdParamsSchema = z.object({
  transactionId: z.string().regex(objectIdRegex, 'Invalid transactionId')
});

export const createTransactionSchema = z.object({
  walletId: z.string().regex(objectIdRegex, 'Invalid walletId'),
  type: z.enum(['expense', 'income']),
  amountPaise: z
    .number()
    .int('amountPaise must be a positive integer')
    .positive('amountPaise must be greater than zero')
    .refine(Number.isSafeInteger, 'Unsafe integer value'),
  currency: z.literal('INR').default('INR'),
  categoryId: z.string().regex(objectIdRegex, 'Invalid categoryId'),
  merchant: z.string().trim().max(120).default(''),
  description: z.string().trim().max(300).default(''),
  notes: z.string().trim().max(1000).default(''),
  occurredAt: z.string().datetime({ offset: true }).or(z.string().datetime()).optional(),
  source: z.enum(['manual', 'csv', 'ocr', 'qr', 'recurring']).default('manual'),
  receiptId: z.string().regex(objectIdRegex).optional()
});

export const updateTransactionSchema = z.object({
  categoryId: z.string().regex(objectIdRegex, 'Invalid categoryId').optional(),
  merchant: z.string().trim().max(120).optional(),
  description: z.string().trim().max(300).optional(),
  notes: z.string().trim().max(1000).optional(),
  occurredAt: z.string().datetime({ offset: true }).or(z.string().datetime()).optional()
});

export const voidTransactionSchema = z.object({
  reason: z.string().trim().min(2, 'Please provide a void reason').max(240).default('Voided by user')
});

export const listTransactionsQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
  sortBy: z.enum(['occurredAt', 'amountPaise', 'createdAt']).default('occurredAt'),
  sortDir: z.enum(['asc', 'desc']).default('desc'),
  search: z.string().trim().max(100).optional(),
  type: z.enum(['expense', 'income', 'transfer_out', 'transfer_in', 'opening_adjustment']).optional(),
  walletId: z.string().regex(objectIdRegex).optional(),
  categoryId: z.string().regex(objectIdRegex).optional(),
  source: z.enum(['manual', 'csv', 'ocr', 'qr', 'transfer', 'recurring']).optional(),
  status: z.enum(['posted', 'voided']).optional(),
  from: z.string().optional(),
  to: z.string().optional()
});
