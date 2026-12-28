# SHINE Tutoring — Architecture

Status: baseline for Milestone 0–1 implementation.
Sources of truth: `docs/implementation-plan.md` (authoritative for architecture/business rules) and `docs/ui_ux_fuctional_spec.md` (authoritative for UI/UX and interactions).

## 1. Repository assessment (Task 1)

State at start of implementation:

- Git repository on `main`, single commit (`First init`), clean working tree.
- Contents: `README.md` (one line), `docs/` (implementation plan, UI/UX spec, promotional poster PNG).
- No application code, `package.json`, lockfile, tests, CI, Docker files, Prisma schema, or environment files.
- Tooling available on the development machine: Node 20.19, npm 10, Homebrew. Docker is not installed locally; Postgres is not installed locally.
- Missing foundation: everything in Milestone 0.

## 2. Technology stack

| Layer             | Choice                                                                       |
| ----------------- | ---------------------------------------------------------------------------- |
| Web framework     | Next.js (App Router)                                                         |
| UI                | React + Tailwind CSS (shadcn/ui-style accessible primitives added as needed) |
| Language          | TypeScript, strict mode                                                      |
| Backend           | Next.js Route Handlers + modular application/service layer                   |
| Database          | PostgreSQL                                                                   |
| ORM/migrations    | Prisma                                                                       |
| Validation        | Zod                                                                          |
| Auth              | Auth.js (email/password, admin-created accounts) — wired in Milestone 1      |
| Unit tests        | Vitest                                                                       |
| Integration tests | Vitest against a real PostgreSQL test database                               |
| E2E               | Playwright                                                                   |
| Background jobs   | PostgreSQL-backed queue (pg-boss), separate worker process                   |
| Email             | Provider adapter behind an application interface                             |
| Web Push          | VAPID-compatible implementation                                              |
| Logging           | Structured JSON logs (pino)                                                  |
| Deployment        | Docker + Docker Compose, portable to a Linux VM (no Azure-only dependencies) |
| CI                | GitHub Actions                                                               |

Rationale and recorded decisions live in `docs/decisions/`.

## 3. Repository layout

Target layout (adapted from the implementation plan; see `docs/decisions/0001-single-app-repo-layout.md`):

```text
.
├── app/                       # Next.js App Router (route groups: (auth), (admin), (tutor), (student))
│   ├── api/                   # Thin route handlers
│   ├── layout.tsx
│   └── page.tsx
├── components/                # ui/, forms/, navigation/, feedback/
├── src/
│   ├── modules/               # Domain modules (identity, users, academic-years, sessions, ...)
│   ├── shared/                # auth, authorization, database, validation, errors, time, logging, result
│   └── config/                # Environment + app config
├── worker/                    # Separate background-worker process (Milestone 8)
├── prisma/                    # schema.prisma, migrations, seed.ts
├── tests/                     # unit/, integration/, e2e/, fixtures/, factories/
├── docs/                      # Plans, architecture, data model, business rules, decisions
├── scripts/
├── .github/workflows/
├── Dockerfile
├── docker-compose.yml
├── .env.example
├── package.json
├── tsconfig.json
└── README.md
```

Deviation from the plan's `apps/web/` + root `src/` layout: a single root Next.js app keeps the domain modules directly importable by both Next.js and the separate worker process without cross-package build plumbing. Documented in ADR 0001.

## 4. Module boundaries

Each domain module owns its rules and persistence-facing code:

```text
src/modules/<module>/
├── domain/          # entities, pure rules, errors
├── application/     # commands, queries, services
├── infrastructure/  # repositories / adapters
├── validation/      # Zod schemas
└── index.ts
```

Introduce folders only as the module is implemented — do not create empty scaffolding.

Dependency direction:

```text
UI / Route Handlers
        |
        v
Application services / use cases
        |
        v
Domain rules and entities
        ^
        |
Repositories / infrastructure adapters
        |
        v
PostgreSQL, email provider, Web Push, job queue
```

Domain code must not import React, Next.js, route handlers, or provider SDKs.

## 5. Request flow

Route handlers / server actions stay thin:

1. Authenticate the user.
2. Validate input with Zod.
3. Call an application service.
4. Map domain errors to HTTP responses / typed results.
5. Return a typed response.

Business rules (capacity, commitment, compliance, approvals, authorization) live in services/domain code, never in components or route handlers.

## 6. Authorization and data isolation

- Central helpers/policies: `requireAuthenticatedUser()`, `requireRole("ADMIN")`, `canAccessAcademicYear(user, yearId)`, `canViewSession(user, sessionId)`, `canEditAttendance(user, attendanceId)`, `canSubmitSessionNote(user, sessionId)`.
- Every protected read/write enforces policy server-side; hiding UI is not authorization.
- Tutor/student queries are scoped by membership and assignment relationships.
- Admins have full access to all years; tutors/students only years they participated in.
- Historical-year writes for tutors/students are rejected.
- Students never see tutor-private notes or admin notes.
- IDs supplied by the browser are never trusted; access is resolved from the authenticated user and database relationships.

## 7. Time handling

- Business timezone: `Asia/Hong_Kong`.
- Persist timestamps in UTC. Store session local date/time with explicit timezone semantics.
- Calendar rules (reminders, month boundaries, term compliance) are evaluated in `Asia/Hong_Kong`.
- All date/time logic goes through `src/shared/time`.

## 8. Background jobs

- Separate worker process using the same domain modules and database.
- Jobs are generated from database state with explicit timestamps; at execution time the worker re-checks current state.
- Idempotency keys are deterministic and unique in the database (notification type + recipient + related entity/month + reminder stage).
- Long-running notification work never runs inside a web request.

## 9. Errors, logging and validation

- External input validated at runtime with Zod; internal service input validated by types plus boundary checks.
- Domain errors are a small typed hierarchy mapped to HTTP statuses in route handlers.
- Structured logging (pino) with no passwords, tokens, push keys or unnecessary personal data.
- Known errors are returned safely; stack traces and secrets are never exposed to clients.

## 10. Testing strategy

- TDD: RED → GREEN → REFACTOR for every behaviour.
- Unit tests: pure domain rules, time calculations, policies.
- Integration tests: real PostgreSQL (accounts/roles, membership access, capacity/concurrency, attendance override, transitions, approvals, notification idempotency).
- E2E (Playwright): the journeys listed in the implementation plan §13.3.
- Quality gates: unit + integration + E2E pass, `tsc --noEmit`, lint, format check, `prisma validate`/migration check, no secrets committed.

## 11. Milestone implementation status

| Milestone                                      | Status                      |
| ---------------------------------------------- | --------------------------- |
| 0 — Repository and engineering foundation      | Complete (verified locally) |
| 1 — Identity, roles and authorization          | Complete (verified locally) |
| 2 — Academic years, terms and session calendar | Complete (verified locally) |
| 3 — Tutor and student management               | Complete (verified locally) |
| 4 — Tutor availability and commitment tracking | Complete (verified locally) |
| 5 — Manual pairing                             | Complete (verified locally) |
| 6 — Session views, attendance and notes        | Complete (verified locally) |
| 7 — Cancellation and rescheduling workflow     | Complete (verified locally) |
| 8 — Notifications and background worker        | Not started                 |
| 9 — Admin dashboard and operational readiness  | Not started                 |
