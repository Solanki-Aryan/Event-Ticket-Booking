import cookieParser from 'cookie-parser';
import cors from 'cors';
import express, { Express } from 'express';
import helmet from 'helmet';
import swaggerUi from 'swagger-ui-express';
import { openApiDocument } from './docs/openapi';
import type { Dependencies } from './container';
import { createAuthenticationMiddleware } from './middleware/authentication.middleware';
import { createErrorHandler, notFoundHandler } from './middleware/error-handler.middleware';
import { createAuthRateLimiter } from './middleware/rate-limit.middleware';
import { createAuthRoutes } from './routes/auth.routes';
import { createHealthRoutes } from './routes/health.routes';
import { createBookingRoutes } from './routes/booking.routes';
import { createEventRoutes } from './routes/event.routes';
import { createUserRoutes } from './routes/user.routes';

export function createApp(deps: Dependencies): Express {
  const { config, logger } = deps;
  const app = express();

  app.disable('x-powered-by');
  if (config.TRUST_PROXY) app.set('trust proxy', 1);

  // Swagger UI needs inline scripts/styles, so the strict CSP is relaxed for the docs path only.
  const strictHelmet = helmet();
  const docsHelmet = helmet({ contentSecurityPolicy: false });
  app.use((req, res, next) =>
    req.path.startsWith('/api/docs') ? docsHelmet(req, res, next) : strictHelmet(req, res, next),
  );
  app.use(
    cors({
      origin: (origin, callback) => {
        // Non-browser clients send no Origin header; browsers must be on the allow-list.
        if (!origin || config.CORS_ORIGINS.includes(origin)) return callback(null, true);
        return callback(null, false);
      },
      credentials: true,
    }),
  );
  app.use(express.json({ limit: '100kb' }));
  app.use(cookieParser());

  const authenticate = createAuthenticationMiddleware(deps.tokenService, deps.tokenSessionService);
  const authRateLimiter = createAuthRateLimiter(
    config.AUTH_RATE_LIMIT_MAX,
    config.AUTH_RATE_LIMIT_WINDOW_MS,
  );

  app.use('/api/health', createHealthRoutes(deps.prisma, deps.redisService));
  app.use(
    '/api/docs',
    swaggerUi.serve,
    swaggerUi.setup(openApiDocument, { customSiteTitle: 'Event Ticket Booking API' }),
  );
  app.get('/api/docs.json', (_req, res) => res.json(openApiDocument));
  app.use('/api/auth', createAuthRoutes(deps.authController, authRateLimiter));
  app.use('/api/users', createUserRoutes(deps.userController, authenticate));

  app.use('/api/events', createEventRoutes(deps.eventController, authenticate));

  app.use('/api', createBookingRoutes(deps.bookingController, authenticate));

  app.use(notFoundHandler);
  app.use(createErrorHandler(logger));
  return app;
}
