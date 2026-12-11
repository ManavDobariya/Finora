import { z } from 'zod';

export const aiChatBodySchema = z.object({
  message: z.string().trim().min(2, 'Please enter a question').max(1000),
  conversationId: z
    .string()
    .regex(/^[0-9a-fA-F]{24}$/, 'Invalid conversationId')
    .optional(),
  preset: z
    .enum(['this_month', 'last_month', 'last_3_months', 'this_week', 'this_year'])
    .optional()
});

export const conversationIdParamsSchema = z.object({
  conversationId: z.string().regex(/^[0-9a-fA-F]{24}$/, 'Invalid conversationId')
});
