# 0001 — Single-app repository layout

Status: Accepted
Date: 2026-12-28
Related: `docs/implementation-plan.md` §5, `docs/architecture.md`

## Context

The implementation plan proposes `apps/web/` for the Next.js app with root-level `src/` for domain modules, plus a separate `worker/` process. With no existing workspace packages, a pnpm monorepo with two packages (`apps/web` and a root `src`) requires cross-package build/transpilation plumbing (`transpilePackages`, package exports, duplicate tsconfigs) for Milestone 0.

## Decision

Use a single root Next.js (App Router) application:

- `app/` — Next.js routes (route groups `(auth)`, `(admin)`, `(tutor)`, `(student)`, `api/`)
- `src/modules/` — domain modules (framework-agnostic)
- `src/shared/` — shared infrastructure helpers
- `src/config/` — env/config
- `worker/` — separate background-worker entrypoint (Milestone 8), importing from `src/modules`
- `prisma/`, `tests/`, `components/`

No pnpm workspace file is required for Milestone 0.

## Consequences

- Domain logic remains importable from both Next.js and the worker without cross-package compilation.
- Route groups, module boundaries, dependency direction, and separation of the worker process are preserved per the plan.
- If a second deployable app is added later, migrate the shared code to a workspace package (`packages/core`) then.
