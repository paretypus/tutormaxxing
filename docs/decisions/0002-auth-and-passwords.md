# 0002 — Authentication and password handling

Status: Accepted (implemented in Milestone 1)
Date: 2026-12-28
Related: `docs/implementation-plan.md` §3.2, §4, §12.1

## Context

Login is email/password with admin-created accounts (no public registration). One account can hold multiple roles. Sessions must use secure, HTTP-only, SameSite cookies; CSRF protection as appropriate; rate limiting on login.

## Decision

- **Auth library:** Auth.js (`next-auth@5.0.0-beta.32`) with the Credentials provider in a Next.js App Router route handler (`app/api/auth/[...nextauth]/route.ts`). Auth.js v5 beta is the maintained App Router-native line; `next-auth@4` (latest stable) does not offer the same server-component `auth()`/`signIn()` APIs. The authorization flow is delegated to Auth.js rather than hand-rolled.
- **Session strategy:** JWT session cookie (Auth.js default) with 8-hour max age, `HttpOnly`, `SameSite=Lax`, `Secure` in production. The JWT carries only `userId` (`types/next-auth.d.ts`); roles and account status are loaded from the database on every request by `getCurrentActor()` so role changes and deactivation take effect immediately.
- **Password hashing:** `@node-rs/argon2` (prebuilt native binaries, works in Node and Docker). Argon2id with library defaults `m=19456 KiB, t=2, p=1` (OWASP minimum).
- **Rate limiting:** in-memory fixed-window limiter per client IP + email for login attempts (20 per 15 minutes). Single-process scope; document as a limitation until a shared store/edge limiter is needed (Phase 1).
- **Protection model:** `middleware.ts` only redirects visitors without a session cookie away from role areas (convenience, not security). The security boundary is server-side: role layouts call `requireRoleForPage`, services call `requireRole`/`hasRole`, and route handlers call `requireAuthenticatedUser` + service checks. Unauthenticated API calls return 401; unauthorized authenticated calls return 403.
- **No public registration:** account creation only through admin UI/server action or admin-only `POST /api/admin/users`.
- **Initial admin:** seeded via `prisma/seed.ts` from `SEED_ADMIN_EMAIL` and `SEED_ADMIN_PASSWORD` (no credentials committed; production must supply secure values).
- **Trusted host:** `trustHost: true` in Auth.js config so deployment behind a TLS reverse proxy works without per-host configuration.

## Consequences

- Adding a DB session table is unnecessary; JWT revocation happens via account deactivation and `getCurrentActor` DB checks.
- If Auth.js v5 beta support stalls, the auth config is isolated in `src/shared/auth/` and can be migrated.
- Login rate limiting is per-process; multi-instance deployments need a shared limiter.
- Account deactivation/password reset remain Phase 1; the `User.accountStatus` field and sign-in check are already in place.
