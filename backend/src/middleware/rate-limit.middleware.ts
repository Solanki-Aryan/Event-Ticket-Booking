import rateLimit from 'express-rate-limit';
import { RequestHandler } from 'express';

export function createAuthRateLimiter(max: number, windowMs: number): RequestHandler {
  return rateLimit({
    windowMs,
    limit: max,
    standardHeaders: true,
    legacyHeaders: false,
    message: {
      success: false,
      error: { code: 'RATE_LIMITED', message: 'Too many attempts, please try again later' },
    },
  });
}
