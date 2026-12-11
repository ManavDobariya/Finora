import cookieParser from 'cookie-parser';
import cors from 'cors';
import express from 'express';
import helmet from 'helmet';
import { env } from './config/env';
import { openApiSpec } from './docs/openapi';
import { csrfAndOriginProtection } from './middleware/csrf';
import { errorHandler } from './middleware/errorHandler';
import { generalApiLimiter } from './middleware/rateLimits';
import { requestIdMiddleware } from './middleware/requestId';
import { sendSuccess } from './middleware/response';
import { aiRouter } from './modules/ai/ai.routes';
import { analyticsRouter } from './modules/analytics/analytics.routes';
import { authRouter } from './modules/auth/auth.routes';
import { budgetsRouter } from './modules/budgets/budgets.routes';
import { categoriesRouter } from './modules/categories/categories.routes';
import { importsRouter } from './modules/imports/imports.routes';
import { notificationsRouter } from './modules/notifications/notifications.routes';
import { planningRouter } from './modules/planning/planning.routes';
import { qrRouter } from './modules/qr/qr.routes';
import { receiptsRouter } from './modules/receipts/receipts.routes';
import { reportsRouter } from './modules/reports/reports.routes';
import { transactionsRouter } from './modules/transactions/transactions.routes';
import { transfersRouter } from './modules/transfers/transfers.routes';
import { usersRouter } from './modules/users/users.routes';
import { walletsRouter } from './modules/wallets/wallets.routes';
import { getQueueMetrics } from './services/jobs.service';
import { Errors } from './utils/errors';

export function createApp() {
  const app = express();

  app.set('trust proxy', 1);
  app.use(requestIdMiddleware);
  app.use(
    helmet({
      crossOriginResourcePolicy: { policy: 'cross-origin' }
    })
  );
  app.use(
    cors({
      origin: (origin, cb) => {
        if (!origin || env.corsOriginsList.includes(origin)) {
          cb(null, true);
        } else {
          cb(Errors.forbidden('CORS origin not allowed'));
        }
      },
      credentials: true,
      methods: ['GET', 'POST', 'PATCH', 'PUT', 'DELETE', 'OPTIONS'],
      allowedHeaders: ['Content-Type', 'Authorization', 'X-CSRF-Token', 'Idempotency-Key', 'X-Request-Id']
    })
  );

  app.use(cookieParser());
  app.use(express.json({ limit: '1mb' }));
  app.use(generalApiLimiter);
  app.use(csrfAndOriginProtection);

  app.get('/api/v1/health', async (req, res, next) => {
    try {
      const queue = await getQueueMetrics();
      sendSuccess(res, req, {
        status: 'ok',
        service: 'finora-backend',
        timezone: 'Asia/Kolkata',
        currency: 'INR',
        queue
      });
    } catch (err) {
      next(err);
    }
  });

  app.get('/api/v1/openapi.json', (_req, res) => {
    res.json(openApiSpec);
  });

  app.use('/api/v1/auth', authRouter);
  app.use('/api/v1/users', usersRouter);
  app.use('/api/v1/wallets', walletsRouter);
  app.use('/api/v1/categories', categoriesRouter);
  app.use('/api/v1/transactions', transactionsRouter);
  app.use('/api/v1/transfers', transfersRouter);
  app.use('/api/v1/budgets', budgetsRouter);
  app.use('/api/v1/planning', planningRouter);
  app.use('/api/v1/receipts', receiptsRouter);
  app.use('/api/v1/imports', importsRouter);
  app.use('/api/v1/qr', qrRouter);
  app.use('/api/v1/analytics', analyticsRouter);
  app.use('/api/v1/notifications', notificationsRouter);
  app.use('/api/v1/reports', reportsRouter);
  app.use('/api/v1/ai', aiRouter);

  app.use((req, _res, next) => {
    next(Errors.notFound(`Route ${req.method} ${req.path} not found`));
  });

  app.use(errorHandler);

  return app;
}
