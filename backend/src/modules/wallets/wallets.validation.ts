import { z } from 'zod';

export const walletIdParamsSchema = z.object({
  walletId: z.string().regex(/^[0-9a-fA-F]{24}$/, 'Invalid walletId')
});

export const createWalletSchema = z.object({
  name: z.string().trim().min(1, 'Wallet name is required').max(60),
  type: z.enum(['cash', 'bank', 'upi', 'card', 'savings']),
  currency: z.literal('INR').default('INR'),
  openingBalancePaise: z
    .number()
    .int('openingBalancePaise must be an integer')
    .min(0, 'Opening balance cannot be negative')
    .refine(Number.isSafeInteger, 'Unsafe integer value')
    .default(0),
  institutionLabel: z.string().trim().max(60).optional()
});

export const updateWalletSchema = z.object({
  name: z.string().trim().min(1).max(60).optional(),
  type: z.enum(['cash', 'bank', 'upi', 'card', 'savings']).optional(),
  institutionLabel: z.string().trim().max(60).optional()
});

export const listWalletsQuerySchema = z.object({
  includeArchived: z
    .enum(['true', 'false'])
    .optional()
    .transform((v) => v === 'true')
});
