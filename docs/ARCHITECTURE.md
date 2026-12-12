# Architecture notes

## Layering (backend)

```
HTTP request
  → middleware (helmet, cors, json, cookies, rate-limit, authenticate, authorize, validate[Zod])
  → Controller      – HTTP only: reads validated input, calls a service, shapes the response
  → Service         – business rules, orchestration, transactions, cache invalidation
  → Repository      – the only layer that talks to Prisma/PostgreSQL (interfaces + Prisma implementations)
  → PostgreSQL
Cross-cutting infrastructure: RedisService → CacheService / TokenSessionService, TokenService (JWT),
BcryptPasswordHasher, PrismaTransactionRunner, Logger.
```

`src/container.ts` is the composition root: it is the only file that instantiates concrete classes and
injects them through constructors (manual dependency injection, no framework). Services depend on
interfaces (`UserRepository`, `EventRepository`, `BookingRepository`, `RefreshTokenRepository`,
`TransactionRunner`, `KeyValueStore`, `PasswordHasher`), which is what makes the unit tests possible
without a database or Redis.

## Booking consistency

* `EventRepository.reserveSeats` is **one conditional `UPDATE … WHERE availableSeats >= n AND eventDate > now`**.
  PostgreSQL row-locks the event row, so concurrent bookings are serialised and re-evaluate the predicate
  after the lock – overselling is impossible without explicit retry loops.
* The booking row is created in the **same transaction**; the price is read after the update, while the row
  lock is held, so `ticketPriceAtBooking` is exactly the price in force when seats were taken.
* Cancellation: `UPDATE bookings … WHERE status = 'CONFIRMED'` (mutually exclusive under concurrency) +
  seat release in the same transaction.
* Safety net: `CHECK` constraints (`availableSeats >= 0`, `<= totalSeats`, `tickets >= 1`, …) live in the migration.
* Admin seat changes use `SELECT … FOR UPDATE` so they cannot race with bookings.

## Authentication model

| Item | Where |
|------|-------|
| Access token | JWT HS256, 15 min, claims `sub, role, sid`, issuer + audience validated; kept **in memory** by the SPA |
| Refresh token | JWT HS256 (separate secret), 7 days, `jti` = row id; **HTTP-only cookie** scoped to `/api/auth`; SHA-256 hash stored in PostgreSQL |
| Session ("family") | `sessionId` shared by every rotation of one login; metadata in Redis `auth:session:{sid}` |
| Rotation | `refresh_tokens` row revoked + new row inserted in one transaction guarded by `revokedAt IS NULL` |
| Reuse detection | presenting a revoked token (or one that is not the session's current token) revokes the whole session family and sets Redis `auth:revoked:{sid}` so existing access tokens die immediately |
| Logout | revokes the family in PostgreSQL, deletes the Redis session, sets the revocation marker, clears the cookie |

PostgreSQL is authoritative. Redis loss never breaks login/refresh; the only degradation is that
already-issued access tokens of a revoked session stay valid until they expire (≤ 15 min).

## Cache invalidation

Keys are `cache:events:v{version}:{list|detail}:…`. Any write that changes event data or seats
(create/update/delete/add-seats/book/cancel) increments `cache:events:version`; old keys become unreachable
and expire by TTL (60 s lists, 120 s details). If Redis is down the loader runs directly.

## Test architecture

| Layer | Tooling | Real services |
|-------|---------|---------------|
| Backend integration (`tests/integration`) | Jest + Supertest | **PostgreSQL** (isolated `etbs_test` DB rebuilt from the migration SQL), **Redis** (DB 15) |
| Backend unit (`tests/unit`) | Jest | none – Redis and repositories mocked |
| Test data | **MongoDB** `etbs_test_fixtures`: fixture documents are written to and read back from Mongo, then inserted into PostgreSQL through Prisma; each Jest run is also stored in the `test_runs` collection | MongoDB |
| Frontend (`frontend/tests`) | Jest + React Testing Library (jsdom) | services layer mocked, real components/routing |

MongoDB is never used to assert PostgreSQL behaviour.
