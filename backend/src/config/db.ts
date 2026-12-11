import mongoose from 'mongoose';
import { env } from './env';
import { logger } from '../utils/logger';

let transactionsSupported: boolean | null = null;

export async function connectDatabase(uri?: string): Promise<typeof mongoose> {
  const targetUri =
    uri || (env.NODE_ENV === 'test' ? env.MONGODB_TEST_URI : env.MONGODB_URI);

  mongoose.set('strictQuery', true);
  const conn = await mongoose.connect(targetUri, {
    serverSelectionTimeoutMS: 5000
  });

  await detectTransactionSupport();
  logger.info('Connected to MongoDB', {
    dbName: conn.connection.name,
    transactionsSupported
  });

  return conn;
}

export async function disconnectDatabase(): Promise<void> {
  await mongoose.disconnect();
  transactionsSupported = null;
}

export async function detectTransactionSupport(): Promise<boolean> {
  if (transactionsSupported !== null) return transactionsSupported;
  try {
    const admin = mongoose.connection.db?.admin();
    if (!admin) {
      transactionsSupported = false;
      return false;
    }
    const hello = await admin.command({ hello: 1 });
    transactionsSupported = Boolean(hello.setName || hello.msg === 'isdbgrid');
  } catch {
    transactionsSupported = false;
  }
  return transactionsSupported;
}

export function isTransactionsSupported(): boolean {
  return transactionsSupported === true;
}
