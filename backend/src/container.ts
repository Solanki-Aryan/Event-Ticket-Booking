import { Express } from 'express';
import Redis from 'ioredis';
import { PrismaClient } from './generated/prisma/client';
import { createApp } from './app';
import { Logger } from './common/utils/logger';
import { AppConfig } from './config/environment.config';
import { createPrismaClient } from './config/database.config';
import { createRedisClient } from './config/redis.config';
import { CacheService } from './infrastructure/cache/cache.service';
import { RedisService } from './infrastructure/redis/redis.service';
import { BcryptPasswordHasher, PasswordHasher } from './infrastructure/security/password-hasher';
import { PrismaTransactionRunner } from './infrastructure/database/prisma-transaction-runner';
import { TokenService } from './infrastructure/security/token.service';
import { AuthController } from './modules/auth/controllers/auth.controller';
import { PrismaRefreshTokenRepository } from './modules/auth/repositories/refresh-token.repository';
import { AuthService } from './modules/auth/services/auth.service';
import { TokenSessionService } from './modules/auth/services/token-session.service';
import { BookingController } from './modules/bookings/controllers/booking.controller';
import { PrismaBookingRepository } from './modules/bookings/repositories/booking.repository';
import { BookingService } from './modules/bookings/services/booking.service';
import { EventController } from './modules/events/controllers/event.controller';
import { PrismaEventRepository } from './modules/events/repositories/event.repository';
import { EventService } from './modules/events/services/event.service';
import { UserController } from './modules/users/controllers/user.controller';
import { PrismaUserRepository } from './modules/users/repositories/user.repository';
import { UserService } from './modules/users/services/user.service';

export interface Dependencies {
  config: AppConfig;
  logger: Logger;
  prisma: PrismaClient;
  redisClient: Redis;
  redisService: RedisService;
  cache: CacheService;
  passwordHasher: PasswordHasher;
  tokenService: TokenService;
  tokenSessionService: TokenSessionService;
  userService: UserService;
  authService: AuthService;
  authController: AuthController;
  userController: UserController;
  eventService: EventService;
  eventController: EventController;
  bookingService: BookingService;
  bookingController: BookingController;
}

export interface Container extends Dependencies {
  app: Express;
  shutdown(): Promise<void>;
}

/** Composition root: the only place where concrete classes are wired together. */
export async function buildContainer(config: AppConfig): Promise<Container> {
  const logger = new Logger(config.LOG_LEVEL);
  const prisma = createPrismaClient(config.DATABASE_URL);

  const redisClient = createRedisClient(config.REDIS_URL, logger);
  const redisService = new RedisService(redisClient, logger);
  await redisService.connect();
  const cache = new CacheService(redisService, logger);

  const passwordHasher = new BcryptPasswordHasher(config.BCRYPT_SALT_ROUNDS);
  const tokenService = new TokenService({
    accessSecret: config.JWT_ACCESS_SECRET,
    refreshSecret: config.JWT_REFRESH_SECRET,
    accessTtlSeconds: config.JWT_ACCESS_TTL_SECONDS,
    refreshTtlSeconds: config.JWT_REFRESH_TTL_SECONDS,
    issuer: config.JWT_ISSUER,
    audience: config.JWT_AUDIENCE,
  });
  const tokenSessionService = new TokenSessionService(redisService);

  const userService = new UserService(new PrismaUserRepository(prisma), passwordHasher);
  const authService = new AuthService(
    userService,
    new PrismaRefreshTokenRepository(prisma),
    tokenService,
    passwordHasher,
    tokenSessionService,
    logger,
  );

  const transactions = new PrismaTransactionRunner(prisma);
  const eventRepository = new PrismaEventRepository(prisma);
  const eventService = new EventService(eventRepository, transactions, cache);
  const bookingService = new BookingService(
    new PrismaBookingRepository(prisma),
    eventRepository,
    transactions,
    cache,
  );

  const dependencies: Dependencies = {
    config,
    logger,
    prisma,
    redisClient,
    redisService,
    cache,
    passwordHasher,
    tokenService,
    tokenSessionService,
    userService,
    authService,
    authController: new AuthController(authService, config),
    userController: new UserController(userService),
    eventService,
    eventController: new EventController(eventService),
    bookingService,
    bookingController: new BookingController(bookingService),
  };

  return {
    ...dependencies,
    app: createApp(dependencies),
    async shutdown() {
      await redisService.disconnect();
      await prisma.$disconnect();
    },
  };
}
