export interface ErrorDetail {
  field?: string;
  issue: string;
}

export type ErrorCode =
  | 'BAD_REQUEST'
  | 'VALIDATION_ERROR'
  | 'UNAUTHENTICATED'
  | 'FORBIDDEN'
  | 'NOT_FOUND'
  | 'CONFLICT'
  | 'PAYLOAD_TOO_LARGE'
  | 'SEMANTIC_ERROR'
  | 'RATE_LIMITED'
  | 'INTERNAL_ERROR';

export class AppError extends Error {
  public readonly statusCode: number;
  public readonly code: ErrorCode;
  public readonly details?: ErrorDetail[];

  constructor(
    statusCode: number,
    code: ErrorCode,
    message: string,
    details?: ErrorDetail[]
  ) {
    super(message);
    this.statusCode = statusCode;
    this.code = code;
    this.details = details;
    Object.setPrototypeOf(this, AppError.prototype);
  }
}

export const Errors = {
  badRequest: (message: string, details?: ErrorDetail[]) =>
    new AppError(400, 'BAD_REQUEST', message, details),
  validation: (message: string, details?: ErrorDetail[]) =>
    new AppError(400, 'VALIDATION_ERROR', message, details),
  unauthenticated: (message = 'Authentication required') =>
    new AppError(401, 'UNAUTHENTICATED', message),
  forbidden: (message = 'You do not have permission to perform this action') =>
    new AppError(403, 'FORBIDDEN', message),
  notFound: (message = 'Resource not found') =>
    new AppError(404, 'NOT_FOUND', message),
  conflict: (message: string, details?: ErrorDetail[]) =>
    new AppError(409, 'CONFLICT', message, details),
  tooLarge: (message = 'Uploaded file exceeds maximum allowed size') =>
    new AppError(413, 'PAYLOAD_TOO_LARGE', message),
  semantic: (message: string, details?: ErrorDetail[]) =>
    new AppError(422, 'SEMANTIC_ERROR', message, details),
  rateLimited: (message = 'Too many requests, please try again shortly') =>
    new AppError(429, 'RATE_LIMITED', message)
};
