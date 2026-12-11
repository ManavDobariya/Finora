export const openApiSpec = {
  openapi: '3.1.0',
  info: {
    title: 'FINORA Personal Finance Platform API',
    version: '1.0.0',
    description:
      'FINORA REST API v1 — integer INR paise ledger, wallets, transfers, budgets, CSV imports, receipt OCR review, QR draft parsing, notifications, and Gemini RAG.'
  },
  servers: [{ url: '/api/v1' }],
  paths: {
    '/health': { get: { summary: 'Health & queue depth check', responses: { '200': { description: 'OK' } } } },
    '/auth/register': { post: { summary: 'Register user account', responses: { '201': { description: 'Created' } } } },
    '/auth/login': { post: { summary: 'Authenticate user', responses: { '200': { description: 'OK' } } } },
    '/auth/refresh': { post: { summary: 'Rotate refresh session', responses: { '200': { description: 'OK' } } } },
    '/auth/logout': { post: { summary: 'Revoke current session', responses: { '200': { description: 'OK' } } } },
    '/auth/logout-all': { post: { summary: 'Revoke all sessions', responses: { '200': { description: 'OK' } } } },
    '/auth/forgot-password': { post: { summary: 'Request password reset', responses: { '200': { description: 'OK' } } } },
    '/auth/reset-password': { post: { summary: 'Complete password reset', responses: { '200': { description: 'OK' } } } },
    '/auth/sessions': { get: { summary: 'List active sessions', responses: { '200': { description: 'OK' } } } },
    '/users/me': {
      get: { summary: 'Get authenticated profile', responses: { '200': { description: 'OK' } } },
      patch: { summary: 'Update profile and theme preferences', responses: { '200': { description: 'OK' } } },
      delete: { summary: 'Soft-delete account and revoke sessions', responses: { '200': { description: 'OK' } } }
    },
    '/wallets': {
      get: { summary: 'List user wallets', responses: { '200': { description: 'OK' } } },
      post: { summary: 'Create wallet', responses: { '201': { description: 'Created' } } }
    },
    '/wallets/{walletId}': {
      get: { summary: 'Get wallet detail', responses: { '200': { description: 'OK' } } },
      patch: { summary: 'Update wallet metadata', responses: { '200': { description: 'OK' } } }
    },
    '/wallets/{walletId}/archive': {
      post: { summary: 'Toggle wallet archive state', responses: { '200': { description: 'OK' } } }
    },
    '/categories': {
      get: { summary: 'List system and user categories', responses: { '200': { description: 'OK' } } },
      post: { summary: 'Create user category', responses: { '201': { description: 'Created' } } }
    },
    '/transactions': {
      get: { summary: 'Paginated transaction listing', responses: { '200': { description: 'OK' } } },
      post: { summary: 'Create expense or income transaction (idempotent)', responses: { '201': { description: 'Created' } } }
    },
    '/transactions/{transactionId}': {
      get: { summary: 'Get transaction detail', responses: { '200': { description: 'OK' } } },
      patch: { summary: 'Update permitted transaction metadata', responses: { '200': { description: 'OK' } } }
    },
    '/transactions/{transactionId}/void': {
      post: { summary: 'Void posted transaction and restore balance', responses: { '200': { description: 'OK' } } }
    },
    '/transfers': {
      post: { summary: 'Atomic wallet-to-wallet transfer', responses: { '201': { description: 'Created' } } }
    },
    '/transfers/{transferId}': {
      get: { summary: 'Get transfer detail', responses: { '200': { description: 'OK' } } }
    },
    '/budgets': {
      get: { summary: 'List budgets with backend progress', responses: { '200': { description: 'OK' } } },
      post: { summary: 'Create budget', responses: { '201': { description: 'Created' } } }
    },
    '/budgets/{budgetId}/progress': {
      get: { summary: 'Get single budget progress', responses: { '200': { description: 'OK' } } }
    },
    '/receipts': {
      get: { summary: 'List receipts', responses: { '200': { description: 'OK' } } },
      post: { summary: 'Upload private receipt image', responses: { '201': { description: 'Created' } } }
    },
    '/receipts/{receiptId}/process': {
      post: { summary: 'Extract OCR draft for review', responses: { '200': { description: 'OK' } } }
    },
    '/receipts/{receiptId}/confirm': {
      post: { summary: 'Confirm draft and create linked expense', responses: { '200': { description: 'OK' } } }
    },
    '/imports': {
      get: { summary: 'List CSV imports', responses: { '200': { description: 'OK' } } },
      post: { summary: 'Upload CSV statement', responses: { '201': { description: 'Created' } } }
    },
    '/imports/{importId}/preview': {
      post: { summary: 'Parse & validate CSV rows with duplicate detection', responses: { '200': { description: 'OK' } } }
    },
    '/imports/{importId}/commit': {
      post: { summary: 'Idempotently commit selected CSV rows', responses: { '200': { description: 'OK' } } }
    },
    '/qr/parse': {
      post: { summary: 'Parse allowlisted payment QR URI into draft', responses: { '200': { description: 'OK' } } }
    },
    '/analytics/summary': { get: { summary: 'Verified income/expense/balance summary', responses: { '200': { description: 'OK' } } } },
    '/analytics/categories': { get: { summary: 'Category spending breakdown', responses: { '200': { description: 'OK' } } } },
    '/analytics/cash-flow': { get: { summary: 'Cash-flow time series', responses: { '200': { description: 'OK' } } } },
    '/notifications': { get: { summary: 'List user notifications', responses: { '200': { description: 'OK' } } } },
    '/reports': {
      get: { summary: 'List generated reports', responses: { '200': { description: 'OK' } } },
      post: { summary: 'Generate formula-safe CSV report', responses: { '201': { description: 'Created' } } }
    },
    '/ai/chat': { post: { summary: 'Gemini RAG personal finance chat', responses: { '200': { description: 'OK' } } } },
    '/ai/conversations': { get: { summary: 'List AI conversations', responses: { '200': { description: 'OK' } } } },
    '/ai/insights': { get: { summary: 'Proactive RAG money-problem solutions & alerts', responses: { '200': { description: 'OK' } } } }
  }
};
