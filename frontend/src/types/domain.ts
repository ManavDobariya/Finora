export type ThemeId =
  | 'midnight-violet'
  | 'pure-obsidian'
  | 'pure-alabaster'
  | 'warm-espresso'
  | 'matcha-sage'
  | 'nordic-sky';

export interface UserPreferences {
  currency: 'INR';
  locale: 'en-IN';
  timezone: 'Asia/Kolkata';
  theme: ThemeId;
  notificationsEnabled: boolean;
  budgetAlertThresholdPercent: number;
}

export interface User {
  id: string;
  name: string;
  email: string;
  status: 'active' | 'suspended' | 'deleted';
  role: 'user' | 'admin';
  emailVerifiedAt: string | null;
  preferences: UserPreferences;
  createdAt: string;
}

export type WalletType = 'cash' | 'bank' | 'upi' | 'card' | 'savings';

export interface Wallet {
  id: string;
  name: string;
  type: WalletType;
  currency: 'INR';
  openingBalancePaise: number;
  currentBalancePaise: number;
  institutionLabel: string | null;
  archivedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface Category {
  id: string;
  scope: 'system' | 'user';
  name: string;
  type: 'expense' | 'income';
  icon: string;
  color: string;
  isArchived: boolean;
}

export type TransactionType =
  | 'expense'
  | 'income'
  | 'transfer_out'
  | 'transfer_in'
  | 'opening_adjustment';

export interface Transaction {
  id: string;
  walletId: string;
  walletName?: string;
  type: TransactionType;
  amountPaise: number;
  currency: 'INR';
  categoryId: string | null;
  categoryName?: string;
  categoryColor?: string;
  categoryIcon?: string;
  merchant: string;
  description: string;
  notes: string;
  occurredAt: string;
  sourceTimezone: string;
  source: 'manual' | 'csv' | 'ocr' | 'qr' | 'transfer' | 'recurring';
  status: 'posted' | 'voided';
  voidedAt: string | null;
  voidReason: string | null;
  transferId: string | null;
  receiptId: string | null;
  createdAt: string;
}

export interface BudgetWithProgress {
  budget: {
    id: string;
    categoryId: string;
    categoryName: string;
    categoryColor: string;
    name: string;
    period: 'weekly' | 'monthly' | 'quarterly' | 'yearly';
    limitPaise: number;
    currency: 'INR';
    startDate: string;
    rolloverEnabled: boolean;
    alertThresholdPercent: number;
    archivedAt: string | null;
  };
  progress: {
    spentPaise: number;
    remainingPaise: number;
    percentUsed: number;
    status: 'on_track' | 'approaching_limit' | 'exceeded';
    periodFrom: string;
    periodTo: string;
  };
}

export interface NotificationItem {
  id: string;
  type: string;
  severity: 'info' | 'warning' | 'critical' | 'success';
  title: string;
  message: string;
  actionUrl: string | null;
  resourceType: string | null;
  resourceId: string | null;
  readAt: string | null;
  createdAt: string;
}

export interface Receipt {
  id: string;
  originalFilename: string;
  mimeType: string;
  sizeBytes: number;
  ocrStatus:
    | 'uploaded'
    | 'queued'
    | 'processing'
    | 'review_required'
    | 'confirmed'
    | 'linked_to_transaction'
    | 'failed'
    | 'expired';
  extractedDraft: {
    merchant: string;
    occurredAt: string | null;
    items: Array<{ name: string; quantity: number; amountPaise: number }>;
    taxPaise: number;
    totalPaise: number | null;
    confidence: number;
    warnings: string[];
  } | null;
  reviewStatus: 'pending' | 'approved' | 'rejected';
  transactionId: string | null;
  errorCode: string | null;
  createdAt: string;
}

export interface ImportJob {
  id: string;
  walletId: string;
  filename: string;
  status: string;
  headers?: string[];
  columnMapping?: Record<string, string>;
  totalRows: number;
  validRows?: number;
  invalidRows?: number;
  duplicateRows?: number;
  committedCount?: number;
  skippedCount?: number;
  failedCount?: number;
  createdAt?: string;
}

export interface ImportRowPreview {
  id: string;
  rowIndex: number;
  normalized: {
    occurredAt: string | null;
    type: 'expense' | 'income' | null;
    amountPaise: number | null;
    merchant: string;
    description: string;
    reference: string;
  };
  validationStatus: 'valid' | 'invalid' | 'possible_duplicate';
  validationErrors: string[];
  selected: boolean;
  commitOutcome: string;
}

export interface AiStructuredResponse {
  answer: string;
  period: { from: string; to: string; timezone: 'Asia/Kolkata' };
  facts: Array<{ label: string; amountPaise: number; currency: 'INR' }>;
  personalizedInstructions: string[];
  moneySolutions: Array<{
    title: string;
    problemDetected: string;
    steps: string[];
    estimatedMonthlyImpactPaise?: number;
    priority: 'high' | 'medium' | 'low';
  }>;
  notificationHighlights: Array<{
    title: string;
    severity: 'info' | 'warning' | 'critical' | 'success';
    message: string;
  }>;
  limitations: string[];
}

export type PeriodPreset =
  | 'this_month'
  | 'last_month'
  | 'last_3_months'
  | 'this_week'
  | 'this_year';
