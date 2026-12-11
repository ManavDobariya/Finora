import { z } from 'zod';

export const updateMeSchema = z.object({
  name: z.string().trim().min(2).max(80).optional(),
  preferences: z
    .object({
      theme: z
        .enum([
          'midnight-violet',
          'pure-obsidian',
          'pure-alabaster',
          'warm-espresso',
          'matcha-sage',
          'nordic-sky'
        ])
        .optional(),
      notificationsEnabled: z.boolean().optional(),
      budgetAlertThresholdPercent: z.number().int().min(50).max(100).optional()
    })
    .optional()
});

export const changePasswordSchema = z.object({
  currentPassword: z.string().min(1),
  newPassword: z
    .string()
    .min(8, 'New password must be at least 8 characters')
    .max(128)
    .regex(/[A-Za-z]/, 'Must contain at least one letter')
    .regex(/[0-9]/, 'Must contain at least one number')
});
