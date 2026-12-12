import { Router } from 'express';
import { PrismaClient } from '../generated/prisma/client';
import { RedisService } from '../infrastructure/redis/redis.service';

export function createHealthRoutes(prisma: PrismaClient, redis: RedisService): Router {
  const router = Router();
  router.get('/', async (_req, res) => {
    let database = false;
    try {
      await prisma.$queryRaw`SELECT 1`;
      database = true;
    } catch {
      database = false;
    }
    const redisUp = await redis.ping();
    // Redis is optional (degraded mode); only the database decides readiness.
    res.status(database ? 200 : 503).json({
      success: database,
      data: { status: database ? (redisUp ? 'ok' : 'degraded') : 'down', database, redis: redisUp },
    });
  });
  return router;
}
