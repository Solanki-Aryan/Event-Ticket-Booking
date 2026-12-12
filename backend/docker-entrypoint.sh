#!/bin/sh
set -e
echo "Applying database migrations..."
npx prisma migrate deploy
if [ "${RUN_SEED:-true}" = "true" ]; then
  echo "Seeding admin account / sample data (idempotent)..."
  npx tsx prisma/seed.ts
fi
exec "$@"
