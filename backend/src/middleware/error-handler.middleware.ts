import { NextFunction, Request, Response } from 'express';
import { AppError } from '../common/exceptions/app-error';
import { Logger } from '../common/utils/logger';

export function notFoundHandler(req: Request, res: Response): void {
  res.status(404).json({
    success: false,
    error: { code: 'ROUTE_NOT_FOUND', message: `Route ${req.method} ${req.path} not found` },
  });
}

interface HttpLikeError extends Error {
  status?: number;
  type?: string;
}

export function createErrorHandler(logger: Logger) {
  // Express identifies error handlers by their four-argument signature.
  return (error: unknown, _req: Request, res: Response, _next: NextFunction): void => {
    if (error instanceof AppError) {
      res.status(error.statusCode).json({
        success: false,
        error: { code: error.code, message: error.message, details: error.details },
      });
      return;
    }

    const httpError = error as HttpLikeError;
    if (httpError?.type === 'entity.parse.failed') {
      res.status(400).json({
        success: false,
        error: { code: 'INVALID_JSON', message: 'Request body is not valid JSON' },
      });
      return;
    }
    if (httpError?.type === 'entity.too.large') {
      res.status(413).json({
        success: false,
        error: { code: 'PAYLOAD_TOO_LARGE', message: 'Request body is too large' },
      });
      return;
    }

    logger.error('Unhandled error', {
      message: httpError?.message,
      stack: httpError?.stack,
    });
    res.status(500).json({
      success: false,
      error: { code: 'INTERNAL_ERROR', message: 'An unexpected error occurred' },
    });
  };
}
