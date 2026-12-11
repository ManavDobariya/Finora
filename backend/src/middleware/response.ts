import { Request, Response } from 'express';

export function sendSuccess<T>(
  res: Response,
  req: Request,
  data: T,
  statusCode = 200,
  extraMeta?: Record<string, unknown>
): void {
  res.status(statusCode).json({
    success: true,
    data,
    meta: {
      requestId: req.requestId,
      ...(extraMeta || {})
    }
  });
}
