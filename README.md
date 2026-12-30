# SHINE Tutoring

Web application for managing the SHINE Tutoring programme: academic years, sessions, tutor availability, student/tutor pairings, attendance, session notes, schedule-change requests, notifications and admin reporting.

- UI/UX and functional specification: [`docs/ui_ux_fuctional_spec.md`](docs/ui_ux_fuctional_spec.md)
- Implementation plan: [`docs/implementation-plan.md`](docs/implementation-plan.md)
- Architecture: [`docs/architecture.md`](docs/architecture.md)
- Data model: [`docs/data-model.md`](docs/data-model.md)
- Business rules: [`docs/business-rules.md`](docs/business-rules.md)
- Decision records: [`docs/decisions/`](docs/decisions/)

## Stack

Next.js (App Router) · React · TypeScript (strict) · Tailwind CSS · PostgreSQL · Prisma · Zod · Vitest · Playwright · Docker Compose.

## Status

Milestones 0–7 (foundation, identity, academic years/sessions, tutor & student management, availability & per-day commitment, bulk sessions, manual pairing, attendance/notes/compliance, cancellation & rescheduling workflow) are in place. Notifications and background worker (Milestone 8) are next. See `docs/architecture.md` §11 and `docs/progress.md`.

Sign in with the seeded admin account from `.env` (`SEED_ADMIN_EMAIL` / `SEED_ADMIN_PASSWORD`; local default `admin@shine.local`).

## Continue from here

The live app now uses the Sky ground UI. Signed-in screens and sign-in share Plus Jakarta Sans, royal headings, mist page ground, white cards, and pill buttons. The nav label is Home. Follow [`DESIGN.md`](DESIGN.md) and [`PRODUCT.md`](PRODUCT.md) for visual and product rules. Reviewed mockups live in [`docs/mockups/sky-screens.html`](docs/mockups/sky-screens.html).

If you are continuing with an agent, the project skills are Impeccable (`.opencode/skills/impeccable/`) and Unslop (`.agents/skills/unslop/`). Restore locked skills with `npx skills experimental_install` when needed. Next product work is Milestone 8: notifications and the background worker.

## Prerequisites

- Node.js 20.9+
- pnpm 9
- PostgreSQL 16 (via Docker Compose or a local install)

## Local setup

### Option A — Docker Compose (PostgreSQL + web)

```bash
docker compose up --build
```

The web app is served at <http://localhost:3000> and migrations are applied on startup.

### Option B — Run the app locally

```bash
cp .env.example .env   # update values, especially AUTH_SECRET
pnpm install
pnpm db:generate
pnpm db:migrate        # requires a running PostgreSQL matching DATABASE_URL
pnpm db:seed
pnpm dev
```

Open <http://localhost:3000>. Health check: <http://localhost:3000/api/health>.

## Scripts

| Command                             | Purpose                              |
| ----------------------------------- | ------------------------------------ |
| `pnpm dev`                          | Start Next.js in development         |
| `pnpm build` / `pnpm start`         | Production build / serve             |
| `pnpm lint`                         | ESLint                               |
| `pnpm format` / `pnpm format:check` | Prettier write / check               |
| `pnpm typecheck`                    | `tsc --noEmit`                       |
| `pnpm test`                         | Unit + integration tests (Vitest)    |
| `pnpm test:unit`                    | Unit tests only                      |
| `pnpm test:integration`             | Integration tests (needs PostgreSQL) |
| `pnpm test:e2e`                     | Playwright end-to-end tests          |
| `pnpm db:generate`                  | Generate Prisma client               |
| `pnpm db:migrate`                   | Create/apply dev migrations          |
| `pnpm db:deploy`                    | Apply committed migrations           |
| `pnpm db:seed`                      | Seed roles                           |
| `pnpm db:validate`                  | Validate Prisma schema               |

## Environment variables

See `.env.example`. Never commit real values; `.env` is gitignored.

Key values:

- `DATABASE_URL` — PostgreSQL connection string
- `AUTH_SECRET` — at least 32 characters, used for session signing (Milestone 1)
- `APP_TIMEZONE` — defaults to `Asia/Hong_Kong`; all business calendar rules use this timezone

## Testing

- Unit tests live in `tests/unit/` and cover pure domain logic.
- Integration tests in `tests/integration/` run against a real PostgreSQL database (`DATABASE_URL`).
- End-to-end tests in `tests/e2e/` use Playwright and start the app automatically.

CI (`.github/workflows/ci.yml`) runs install, Prisma generate, migrations, lint, format check, typecheck, tests, build and Playwright smoke tests against a PostgreSQL service container.

## Deployment

The `Dockerfile` builds a self-contained Node 20 image that applies migrations on start and serves the Next.js app. It has no Azure-only dependencies and can run on a Linux VM with Docker Compose behind a TLS reverse proxy.
