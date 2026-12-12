# TicketHub Frontend

React + TypeScript frontend for the Event Ticket Booking system.

## Prerequisites

- Node.js 22+
- npm
- Running backend API (or the root Docker Compose stack)

## Local setup

```bash
cd frontend
npm ci
cp .env.example .env
npm run dev
```

The development server runs at `http://localhost:5173` and proxies `/api` to the backend.

## Environment

| Variable            | Purpose                          | Default                 |
| ------------------- | -------------------------------- | ----------------------- |
| `VITE_API_URL`      | API base URL                     | `/api`                  |
| `VITE_PROXY_TARGET` | Vite proxy target in development | `http://localhost:4000` |

Use `VITE_API_URL=/api` for same-origin deployments behind nginx.

## Scripts

```bash
npm run dev            # Vite development server
npm run build          # Type-check and create production bundle
npm run preview        # Preview the production bundle
npm run typecheck      # TypeScript validation
npm run lint           # ESLint
npm run format         # Format files with Prettier
npm run format:check   # Check formatting
npm test               # Jest unit/integration tests
npm run test:coverage  # Jest coverage
npm run test:e2e       # Playwright E2E tests
```

## Architecture

```text
src/
  components/    reusable UI, layout, and route guards
  context/       authentication and toast state
  hooks/         shared async/debounce hooks
  lib/           Axios client, environment config, and formatting helpers
  pages/         route-level pages
  services/      API clients
  types/         shared TypeScript types
tests/           Jest unit/integration tests
e2e/             Playwright end-to-end tests
```

The app uses React Router for navigation, TanStack Query for provider setup, Axios for API calls,
React Hook Form + Zod for form validation, and Tailwind CSS for styling.

## Authentication

Access tokens are kept in memory. The HTTP-only refresh cookie is sent with credentials and used
for session restoration and token refresh. The Axios interceptor retries expired access tokens
once and clears session state when the session is revoked.

## Production deployment

The frontend Docker image uses a multi-stage build:

1. Node.js builds the Vite application.
2. nginx serves the static `dist` directory.
3. nginx proxies `/api` to the `backend:4000` service.
4. SPA routes fall back to `index.html`.

```bash
docker build -t event-ticket-booking-frontend .
docker run --rm -p 8080:80 event-ticket-booking-frontend
```

The root `docker-compose.yml` also defines the frontend service.

## Testing

Run unit/integration tests with `npm test`. Playwright browser tests require Chromium:

```bash
npx playwright install chromium
npm run test:e2e
```

E2E tests use mocked API responses and do not require a running backend.
