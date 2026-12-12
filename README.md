# Event Ticket Booking System (TicketHub)

A full-stack event ticket booking application: users browse/search upcoming events and book or cancel
tickets; admins manage events and seat capacity.

> **Status honesty:** everything listed under *Verified* below was actually executed. Items under
> *Not verified / limitations* were **not** run in the environment that generated this project – please
> read that section before relying on them.

## Features

* Registration, login, **JWT access + refresh tokens**, refresh-token **rotation and reuse detection**, logout, multi-session support
* Role-based authorisation (`USER`, `ADMIN`), HTTP-only refresh cookie, CORS allow-list, Helmet, auth rate limiting
* Event CRUD (admin), **search / filter** (name, venue, category, date range, price range), sorting, pagination, add seats
* Ticket booking & cancellation with **transactional, oversell-proof seat accounting** and exact `Decimal` pricing
* **Redis** caching of event lists/details/searches with safe invalidation, plus Redis-backed session/revocation state
* React SPA: login/register, events dashboard, event details + booking, my bookings, admin dashboard, create/update event, profile, 404
* Swagger/OpenAPI docs at `/api/docs`

## Technology stack

| Area | Technology |
|------|-----------|
| Backend | Node.js 22, TypeScript (strict), Express, Zod, JWT (`jsonwebtoken`), `bcrypt`, `ioredis`, Helmet, `express-rate-limit`, Swagger UI |
| Database | **PostgreSQL 16** via **Prisma 7** (`@prisma/adapter-pg`), SQL migrations |
| Cache / sessions | **Redis 7** |
| Test data | **MongoDB** (dedicated instance) – fixtures + test-run reports only |
| Frontend | React 18, TypeScript, Vite, Tailwind CSS 3, React Router 6, Axios, React Hook Form, Zod |
| Testing | Jest, Supertest, React Testing Library |
| Tooling | ESLint, Prettier, Docker, Docker Compose, Git |

## Repository layout

```
event-ticket-booking-system/
├── backend/
│   ├── prisma/ schema.prisma · migrations/ · seed.ts
│   ├── src/
│   │   ├── config/            environment (Zod-validated), database, redis
│   │   ├── common/            constants, enums, exceptions, interfaces, utils
│   │   ├── infrastructure/    redis/ · cache/ · security/ (bcrypt, JWT) · database/ (transaction runner)
│   │   ├── middleware/        authentication · authorization · validation · error-handler · rate-limit
│   │   ├── modules/{auth,users,events,bookings}/  controllers · services · repositories · dto · entities
│   │   ├── routes/            one router factory per module + health
│   │   ├── docs/openapi.ts    OpenAPI 3 document
│   │   ├── container.ts       composition root (dependency injection)
│   │   ├── app.ts · server.ts
│   └── tests/ unit · integration · fixtures · helpers
├── frontend/
│   ├── src/ components/(ui, layout) · pages · context · hooks · services · lib · types
│   └── tests/
├── docs/ ARCHITECTURE.md · test-report/
├── prompts/               AI chat-history placeholder (see below)
├── scripts/merge-coverage.cjs
├── docker-compose.yml · .env.example · README.md · .gitignore · .editorconfig
```

Architecture, booking-consistency and authentication details: [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md).

## PostgreSQL design

Tables `users`, `events`, `bookings`, `refresh_tokens` (UUID PKs). Money is `DECIMAL`. Highlights:

* Unique: `users.email`, `events.eventCode`, `refresh_tokens.tokenHash`
* Indexes: event `eventDate/category/venue/name/ticketPrice`, booking `(userId, bookedAt)/eventId/status`, token `userId/sessionId/expiresAt`
* FKs: bookings → users/events are `ON DELETE RESTRICT`; refresh_tokens → users is `CASCADE`
* `CHECK` constraints: `availableSeats >= 0`, `availableSeats <= totalSeats`, `totalSeats > 0`, `ticketPrice >= 0`, `tickets >= 1`
* `refresh_tokens` has one extra column versus the brief, `sessionId`, which groups rotated tokens for reuse detection

Schema: [`backend/prisma/schema.prisma`](backend/prisma/schema.prisma) · migration: [`backend/prisma/migrations/`](backend/prisma/migrations).

## API summary (full docs: `/api/docs`)

| Method | Endpoint | Access |
|--------|----------|--------|
| POST | `/api/auth/register` · `/login` · `/refresh` · `/logout` | public (rate-limited) |
| GET / PATCH | `/api/users/me` | authenticated |
| POST | `/api/events` | ADMIN |
| GET | `/api/events` · `/api/events/search` · `/api/events/:id` | authenticated |
| PUT / DELETE | `/api/events/:id` | ADMIN |
| POST | `/api/events/:id/add-seats` | ADMIN |
| POST | `/api/events/:id/book` | authenticated |
| GET | `/api/bookings/me` | authenticated |
| POST | `/api/bookings/:id/cancel` | booking owner |
| GET | `/api/health` | public |

Responses: `{ "success": true, "data": …, "meta": { page, limit, total, totalPages } }` or
`{ "success": false, "error": { "code", "message", "details?" } }`.

## Getting started

### Option A – Docker Compose (not executed during generation, see limitations)

```bash
cp .env.example .env          # then replace every value marked CHANGE
docker compose up -d --build
```

* App: http://localhost:8080 · API: http://localhost:4000 · Swagger: http://localhost:4000/api/docs
* The backend container runs `prisma migrate deploy` and the idempotent seed on start (creates the admin from `ADMIN_EMAIL`/`ADMIN_PASSWORD`, plus demo events when `SEED_SAMPLE_DATA=true`).

### Option B – local development

Prerequisites: Node 22+, PostgreSQL 16, Redis 7 (and MongoDB 7 only to run the tests). Start just the databases with
`docker compose up -d postgres redis mongo` or use local installs.

```bash
# backend
cd backend
cp .env.example .env            # edit DATABASE_URL and the two JWT secrets (openssl rand -hex 48)
npm install                     # also runs `prisma generate`
npm run db:deploy               # applies migrations  (use `npm run db:migrate` while developing)
npm run db:seed                 # admin account + sample events (idempotent)
npm run dev                     # http://localhost:4000

# frontend (second terminal)
cd frontend
cp .env.example .env
npm install
npm run dev                     # http://localhost:5173  (proxies /api to :4000)
```

### Environment variables

See [`backend/.env.example`](backend/.env.example) (PORT, `DATABASE_URL`, `REDIS_URL`, `MONGODB_URI`, JWT secrets/TTL/issuer/audience,
`BCRYPT_SALT_ROUNDS`, `CORS_ORIGINS`, cookie flags, rate-limit, admin seed) and
[`frontend/.env.example`](frontend/.env.example) (`VITE_API_URL`). The backend refuses to start with missing/short/identical
secrets, and in `production` it requires `COOKIE_SECURE=true`. No real credentials are committed.

## Running the tests

Prerequisites: PostgreSQL, Redis and MongoDB reachable on their default local ports (overridable with
`TEST_DATABASE_URL`, `TEST_REDIS_URL`, `TEST_MONGODB_URI`; the Postgres user needs `CREATE DATABASE`).

```bash
cd backend  && npm test                 # all backend tests (serial)
cd backend  && npm run test:unit        # unit tests only (no DB needed except the Jest global setup)
cd backend  && npm run test:coverage    # + coverage and refreshes docs/test-report
cd frontend && npm test                 # React Testing Library tests
cd frontend && npm run test:coverage
```

The test database `etbs_test` is created and rebuilt automatically (a guard refuses names without `test`).
Each test resets tables and flushes Redis DB 15.

### Verified results (actual output of the final run, 2026-12-11)

| Suite | Tests | Passed | Failed | Statements | Branches | Functions | Lines |
|-------|------:|-------:|-------:|-----------:|---------:|----------:|------:|
| Backend (7 suites) | 138 | 138 | 0 | 98.29 % | 87.89 % | 100 % | 98.95 % |
| Frontend (5 suites) | 46 | 46 | 0 | 87.06 % | 74.42 % | 78.34 % | 88.68 % |

Also verified: backend & frontend `tsc --noEmit` (strict), ESLint (no findings), `vite build`, backend `tsc` production build,
migration SQL applied to a clean PostgreSQL 16, seed run twice (idempotent), compiled server started and exercised with `curl`
(health, login, filtered event listing). Reports: [`docs/test-report/`](docs/test-report) (also stored in MongoDB `test_runs`).

Backend coverage focus: auth service/token rotation, booking & event services, repositories, middleware – all ≥ 80 %.

## MongoDB testing strategy

MongoDB is the **test-data store**. `tests/helpers/mongo-fixture-store.ts` writes the declarative fixtures
(`tests/fixtures/fixture-data.ts`) to the `etbs_test_fixtures` database; every integration test reads them back from Mongo and
persists them to PostgreSQL via Prisma. A custom Jest reporter stores each run summary in `test_runs`.
All persistence behaviour (constraints, FKs, transactions, concurrency) is asserted against **real PostgreSQL**, never MongoDB.
A dedicated MongoDB instance is used (not `mongodb-memory-server`).

## Redis implementation

`RedisService` (failure-tolerant ioredis wrapper) → `CacheService` (read-through, version-based invalidation) and
`TokenSessionService` (`auth:session:*`, `auth:revoked:*`). Redis outages are logged and bypassed; the DB stays the source of
truth (covered by a test that runs the API with an unreachable Redis).

## Docker

`docker-compose.yml` defines postgres, redis, mongo, backend and frontend (nginx + `/api` reverse proxy) on one network, with
health checks, `depends_on: service_healthy`, and named volumes for all three data stores.

## Troubleshooting

* **`Invalid environment configuration`** – a required variable is missing, a JWT secret is < 32 chars/identical, or `NODE_ENV=production` without `COOKIE_SECURE=true`.
* **Cookies not sent in dev** – use the Vite dev server (`:5173`) so `/api` is proxied same-origin; if the API is on another origin set `CORS_ORIGINS` and `VITE_API_URL`, and use `COOKIE_SAME_SITE=none` + HTTPS.
* **Tests can't connect** – start PostgreSQL/Redis/MongoDB or set the `TEST_*` variables.
* **`prisma generate` fails offline** – Prisma's CLI fetches engine metadata from `binaries.prisma.sh`; allow that host.
* **429 Too many requests** – auth endpoints are limited (default 20 / 15 min per IP); adjust `AUTH_RATE_LIMIT_*`.

## Git history & TDD

A fresh Git repository was created and the history in this archive is the real history of the session (conventional commits,
with a `Co-authored-by: Claude` trailer on every commit because the code was AI-written). The author identity is a placeholder
(`Project Developer <developer@example.com>`); change it with `git config` for future commits.

Red → Green was genuinely followed (tests committed and run **failing first**, then implementation) for: authentication
(28 tests), event management (40) and booking/cancellation (27). Not strictly test-first: the PostgreSQL integrity tests
(they verify the already-written schema, so they passed immediately), the mock-based backend unit tests (added afterwards to
cover branches), and the entire frontend test-suite (written after the UI). Commits are
coarse (one per feature) rather than one per red/green/refactor micro-step.

## Not verified / limitations (read this)

1. **Docker was not available** where this was built. `Dockerfile`s, `nginx.conf` and `docker-compose.yml` have **never been built or run**; the compose file was only parsed as YAML and the backend's clean `npm ci` + build was simulated outside Docker. Expect to possibly fix small issues on first `docker compose up`.
2. **Prisma migration SQL is hand-written.** Prisma's engine download host was unreachable, so `prisma migrate dev` could not generate it. The SQL was applied to PostgreSQL 16 and the whole test-suite runs on it, but you should run `npx prisma migrate dev` once and confirm Prisma reports **no drift** (the `CHECK` constraints are intentionally outside Prisma's schema language and may be reported).
3. **Testcontainers was not used**; integration tests use locally running PostgreSQL/Redis/MongoDB (use the compose services).
4. **The frontend was never opened in a real browser.** It is covered by jsdom tests, type-checking and a production build only; visual polish and responsiveness on devices are unverified. **No screenshots** were generated.
5. Access tokens of a revoked session are rejected immediately only while Redis is up; with Redis down they remain valid until they expire (≤ 15 min). The auth rate limiter is in-memory (per instance).
6. No load/performance testing beyond the concurrency tests (14 parallel booking requests, 25 parallel reservations).
7. Admins cannot delete events that have any bookings (FK `RESTRICT`); there is no admin UI for deactivating users or managing other users' bookings.
8. `npm audit` was not reviewed/acted on.
9. The **AI chat history** requirement is **not satisfied** – see `prompts/README.md`.

## My AI Usage

> This section is written by the AI that generated the project. Items that only *you* can truthfully state are marked
> **[YOU MUST COMPLETE]** – do not submit them as-is.

**AI tools used:** Claude (Anthropic) in a single automated session that had a Linux sandbox (shell, file editing, PostgreSQL 16 / Redis / MongoDB installed locally for testing).

**Tasks assisted by AI:** essentially all of it – architecture, Prisma schema and migration SQL, every backend and frontend source file,
all tests, Docker/compose files, OpenAPI document, scripts and this documentation. The AI also ran the tests, read failures and fixed
the code (e.g. fixed Prisma-client import extensions that broke the compiled build, a Docker `NODE_ENV`/cookie conflict, test-query ambiguities).

**How suggestions were validated (by the AI):** failing-test-first for auth/events/bookings; running the full suites against real
PostgreSQL/Redis/MongoDB; strict `tsc`, ESLint, production builds; a live `curl` smoke test of the compiled server; checking the
migration against a clean database. These are automated checks, **not** a human code review.

**What was implemented or modified manually:** **[YOU MUST COMPLETE]** – the AI cannot know what you changed. Nothing in this repository
was written or edited by a human during generation.

**Human review status:** **[YOU MUST COMPLETE]** – no human has reviewed this code yet. Review at least the authentication flow,
booking transactions and security configuration before any real use.

**Impact on workflow:** the AI produced the entire first working version (184 automated tests, full stack) in one session; the
remaining work for a human is review, running the unverified parts (Docker, browser), adding the chat export, and rotating all secrets.

## License

Not specified – add one before publishing.
