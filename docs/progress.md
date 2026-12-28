# Implementation Progress Log

Newest entries first.

## Milestone 7 follow-up — change/cancellation requests move to Availability (date-based)

Status: complete (verified locally on 2026-12-28).

### Change

- Removed session-level "Request reschedule"/"Request cancellation" UI, the session change-request page/form and its actions. Tutor change/cancellation requests are now based on availability from the Availability screen.
- Availability "Request an availability change" form:
  - Controlled fields (date / requested change / reason) prevent losing input after validation errors.
  - Marking a date unavailable is treated as a cancellation: shows a minimum-commitment warning when remaining confirmed assigned sessions in that month would fall below `tutorMinSessionsPerMonth`, and requires the mandatory SHINE lead-agreement checkbox. Both `leadAgreementConfirmed` and `commitmentWarningTriggered` are stored on the request and shown in the admin queue; warning never blocks submission.
  - Marking a date available requires neither checkbox nor warning.
  - Calendar now carries per-day `assignedSessionCount` and monthly `assignedSessionsInMonth` to compute the warning client-side.
- Admin approval of an unavailable request marks the date unavailable and removes that tutor's confirmed assignments on non-cancelled sessions on that date (on/after today HKT), preserving history; approvals for available add availability; rejections leave availability and assignments unchanged.
- Legacy session-level RESCHEDULE/CANCELLATION admin review support and service tests remain for compatibility; tutor UI no longer creates them.

### Tests

- Updated unit/integration tests for the mandatory lead-agreement field on unavailability requests and warning metadata.
- Rewrote `tests/e2e/change-requests.spec.ts` to the availability-based flow: warning shown, checkbox error enforced, two requests submitted from Availability, admin rejects one (assignment/availability unchanged) and approves one (availability false, assignment REMOVED, session remains PLANNED, tutor no longer sees session in Upcoming Sessions).
- Updated `tests/e2e/availability.spec.ts` to confirm the lead-agreement checkbox.

### Commands run and results

| Command                                                | Result                      |
| ------------------------------------------------------ | --------------------------- |
| `pnpm format:check` / `pnpm lint` / `pnpm typecheck`   | Passed                      |
| `pnpm test`                                            | Passed: 28 files, 141 tests |
| `pnpm build`                                           | Passed                      |
| `NEXT_DIST_DIR=.next-e2e PORT=3100 CI=1 pnpm test:e2e` | Passed: 18 tests            |

## Milestone 7 follow-up — reschedule requests select from next available sessions (unavailable dates)

Status: complete (verified locally on 2026-12-28).

### Change

- Reschedule requests no longer accept free date/time input. `getTutorChangeRequestContext` returns `rescheduleOptions`: upcoming `PLANNED`/`OPEN` sessions in the same academic year where the tutor is **not** marked available on that date (submitted availability), excluding the current session, and limited to the current session's term dates when a term is linked, sorted by date/time.
- `rescheduleRequestSchema` now takes `targetSessionId` + `reason`; `createRescheduleRequest` derives proposed date/start/end from the selected target session and rejects targets not in the available options (and same-slot targets).
- Tutor reschedule form shows a "New session" select of available options (or a no-options message) instead of date/time fields. Admin review, approval/rejection, notice calculation, snapshots and risk flags are unchanged (conflict flag still evaluates the selected slot against the tutor's other assigned sessions).

### Tests

- Updated `tests/unit/change-requests.test.ts`, `tests/integration/change-requests.test.ts` (options filtering, invalid targets, target-derived proposed slot, risk scenarios) and `tests/e2e/change-requests.spec.ts` (select next available session).

### Commands run and results

| Command                                                | Result                      |
| ------------------------------------------------------ | --------------------------- |
| `pnpm format:check` / `pnpm lint` / `pnpm typecheck`   | Passed                      |
| `pnpm test`                                            | Passed: 28 files, 141 tests |
| `pnpm build`                                           | Passed                      |
| `NEXT_DIST_DIR=.next-e2e PORT=3100 CI=1 pnpm test:e2e` | Passed: 18 tests            |

## Milestone 7 follow-up — approved unavailability removes confirmed pairings on that date

Status: complete (verified locally on 2026-12-28).

### Fix

- Approving an `AVAILABILITY_CHANGE` request that marks a tutor unavailable now removes that tutor's active `CONFIRMED` `SessionAssignment` rows for all non-cancelled sessions on that date in that academic year (on/after today in `Asia/Hong_Kong`). Removed rows are preserved with status `REMOVED` and `SessionAssignmentHistory` entries (`REMOVED`, actor = reviewing admin). Past and cancelled sessions are untouched. Approved availability changes that add availability are unchanged. (ADR 0011 updated.)
- Admin approval response message reports removed pairing count; pairing workspace shows the change in history; freed capacity becomes available.
- Local dev data repaired for a tutor's 2027-01-07 confirmed assignments (3 removed with history) to match the corrected behavior.

### Tests

- `tests/integration/change-requests.test.ts` availability workflow test now pairs a student before approving unavailability and asserts: assignment becomes `REMOVED`, history row recorded, tutor upcoming sessions excludes the session, tutor session detail is forbidden, pairing workspace has no active assignments and shows `REMOVED` history.

### Commands run and results

| Command                                                | Result                      |
| ------------------------------------------------------ | --------------------------- |
| `pnpm format:check` / `pnpm lint` / `pnpm typecheck`   | Passed                      |
| `pnpm test`                                            | Passed: 28 files, 141 tests |
| `pnpm build`                                           | Passed                      |
| `NEXT_DIST_DIR=.next-e2e PORT=3100 CI=1 pnpm test:e2e` | Passed: 18 tests            |

## Milestone 7 — Cancellation and rescheduling workflow

Status: complete (verified locally on 2026-12-28).

### Delivered

- Migration `20261228171607_change_request_workflow`: extended `SessionChangeRequest` (proposed slot, lead agreement, notice minutes, commitment warning, original snapshot, reviewer/admin note), added `SessionChangeRiskFlag` and `SessionHistory`, added nullable risk configuration columns on `AcademicYearSettings` (ADR 0011).
- Shared time helper `businessDateTimeToUtc` for converting `Asia/Hong_Kong` session date/time to UTC notice calculations.
- Change-requests module: tutor request context (upcoming/assigned/active checks, notice minutes, minimum-commitment warning), reschedule/cancellation request creation with validation and duplicate-pending guard, per-date availability requests routed into the same workflow, configurable risk-flag evaluation (`SHORT_NOTICE`, `REPEATED_RESCHEDULING`, always-on `SCHEDULING_CONFLICT` overlap check), admin queue listing with recent requests, approval/rejection applying session or availability changes only after approval, session change history records, risk flag review/resolve workflow, admin-only enforcement, students forbidden from slot swaps.
- Tutor UI: session detail "Request reschedule" / "Request cancellation" actions, change request page with reschedule/cancellation tabs (mandatory lead-agreement checkbox, commitment warning banner, notice period, original slot), `/tutor/change-requests` pending + history with flags/decisions/admin notes; nav updated.
- Admin UI: `/admin/change-requests` queue with pending cards (original/proposed slot, notice, reason, flags + mark reviewed/resolved, recent requests, admin note + approve/reject actions) and reviewed history; admin session detail "Session change history" section; admin availability page links to queue; nav/dashboard updated.

### Tests added

- Unit: `tests/unit/change-requests.test.ts` (`businessDateTimeToUtc`, notice formatting, reschedule/cancellation/review/flag schemas, mandatory checkbox).
- Integration (PostgreSQL): `tests/integration/change-requests.test.ts` — reschedule validation/notice calculation/approval/rejection/history/original snapshot, cancellation checkbox/warning/approval/rejection/assignments preserved/student forbidden, availability change approval/rejection applying to calendar, configured short-notice + repeated flags and flag review/resolve, scheduling conflict flag + disabled-threshold defaults.
- E2E: `tests/e2e/change-requests.spec.ts` — tutor cancellation warning + mandatory checkbox error + submission, reschedule submission, admin reviews repeated-risk flag, rejects reschedule (session unchanged), approves cancellation (session CANCELLED), session change history shown.

### Commands run and results

| Command                                                                   | Result                                                     |
| ------------------------------------------------------------------------- | ---------------------------------------------------------- |
| `pnpm prisma migrate dev --name change_request_workflow`                  | Applied migration `20261228171607_change_request_workflow` |
| `pnpm format:check` / `pnpm lint` / `pnpm typecheck`                      | Passed                                                     |
| `pnpm test`                                                               | Passed: 28 files, 141 tests                                |
| `pnpm build`                                                              | Passed                                                     |
| `NEXT_DIST_DIR=.next-e2e PORT=3100 CI=1 pnpm test:e2e` (production build) | Passed: 18 tests                                           |

### Notes / gaps

- Notification delivery on request submission/decision is Milestone 8.
- Risk thresholds remain disabled by default (`null`); admin UI for configuring them is pending open decision 2.
- Replacement-tutor suggestion/selection is Phase 1 and not implemented.
- Commitment warning uses a provisional per-month assigned-session count (ADR 0011); revisit if open decision 8 changes the commitment basis.

### Next step

Milestone 8 — Notifications and background worker.

## Milestone 6 — Session views, attendance and notes

Status: complete (verified locally on 2026-12-28).

### Delivered

- Migration `20261228163711_attendance_notes`: `Attendance`, `AttendanceAuditEvent`, `StudentSessionNote`, `AdminSessionNote` (ADR 0010).
- Attendance module: attendance + notes service with session row locking, audit events, admin override precedence, trial-to-active automation, admin session attendance detail + admin notes, admin attendance session summaries, tutor upcoming/past session lists and session detail, student term compliance calculation and student attendance/session records, privacy enforcement (students never receive notes).
- Compliance rules: per-term eligible sessions within term date range excluding cancelled and late-added sessions (session creation date in Asia/Hong_Kong after term start), required = ceil(eligible × required%), percentage + attended/required display, operational attendance for late-added sessions retained and visible flagged as excluded.
- Tutor UI: dashboard next-upcoming session with View session/Log session, Upcoming Sessions, Past Sessions with missing-note counts, session detail with attendance/notes/previous logs, full-screen log form with optional prompts and admin-override lockout; tutor nav updated.
- Admin UI: `/admin/attendance` session summaries + missing notes; session detail enhanced with attendance summary, per-student attendance/notes, admin override button, read-only tutor notes and admin notes form; nav/dashboard link.
- Student UI: dashboard with next upcoming session + assigned tutor and attendance progress (% and attended/required), `/student/sessions`, `/student/attendance` (term summaries + session records + late-added flags); nav updated.

### Tests added

- Unit: `tests/unit/attendance.test.ts` (ceiling rounding, percentage, zero eligible, schema validation).
- Integration (PostgreSQL): `tests/integration/attendance.test.ts` — tutor logging with optional notes + reopen/complete/clear, previous logs, unassigned/cancelled guards; admin override precedence + audit events + tutor cannot overwrite + trial-to-active with overridden absence; term compliance excluding cancelled and late-added sessions with operational attendance retained and student privacy; dynamic tutor upcoming/past lists.
- E2E: `tests/e2e/attendance.spec.ts` — full tutor logging journey (blank notes → notes required → complete → second session → student Active), student dashboard/sessions/attendance with 100% progress and no private notes; admin override + admin note + tutor override lockout journey.

### Commands run and results

| Command                                                                   | Result                                              |
| ------------------------------------------------------------------------- | --------------------------------------------------- |
| `pnpm prisma migrate dev --name attendance_notes`                         | Applied migration `20261228163711_attendance_notes` |
| `pnpm format:check` / `pnpm lint` / `pnpm typecheck`                      | Passed                                              |
| `pnpm test`                                                               | Passed: 26 files, 131 tests                         |
| `pnpm build`                                                              | Passed                                              |
| `NEXT_DIST_DIR=.next-e2e PORT=3100 CI=1 pnpm test:e2e` (production build) | Passed: 17 tests                                    |

### Notes / gaps

- Missing-notes reminders (10 PM, 18 hours, month-end) and other scheduled notifications arrive in Milestone 8.
- Late-added definition (session creation date in HKT after term start) is a provisional interpretation recorded in ADR 0010.
- Student reminders excluded; no student-facing notes exposure.
- Tutor notes/admin notes audit UI beyond operational history remains Phase 1.

### Next step

Milestone 7 — Cancellation and rescheduling workflow.

## Milestone 5 — Manual pairing

Status: complete (verified locally on 2026-12-28).

### Delivered

- Migration `20261228160141_session_pairings`: `SessionAssignment` (`DRAFT`/`CONFIRMED`/`REMOVED`), `SessionAssignmentHistory` (`CONFIRMED`/`ASSIGNED`/`REMOVED`), and partial unique index for active student assignments per session (ADR 0009). Migration folder timestamps from earlier manual migrations were normalized to UTC so shadow-database ordering matches dependency order (`20261228152817_tutors_students_enrolments`, `20261228155021_availability_per_day`).
- Pairings module: workspace query (session summary, eligible tutors available on date, active enrolled students, active/draft assignments, previous pairing history, assignment history), draft save/replace, confirm with review validation, confirmed-mode immediate assign/reassign/remove, history recording, session row locking for concurrency safety, admin-only enforcement.
- Admin UI: `/admin/pairings` session list + pairing status; `/admin/sessions/[id]/pairings` mobile-first workspace with capacity/ratio indicator, student/tutor cards, grouped tutors, slide-up detail panels (student-first and tutor-first assignment flows, previous pairings, placeholders for attendance/notes), draft autosave + explicit Save draft, confirm review dialog (assigned/tutor counts/capacity/unassigned), confirmed-mode immediate edits, recent + full pairing history; nav/dashboard links and session detail link.
- Dev tooling: `NEXT_DIST_DIR` support in `next.config.ts` and configurable Playwright port so verification builds do not clobber a running `pnpm dev` `.next` directory.

### Tests added

- Unit: `tests/unit/pairings.test.ts` (schemas, duplicate-student rejection, confirmed-mode inputs).
- Integration (PostgreSQL): `tests/integration/pairings.test.ts` — eligibility filtering (availability per date incl. both same-day sessions, discontinued/other-year students), draft save/restore/validation/authorization, confirm + multiple students per tutor + reassign/remove history/capacity block, concurrent confirmed assignments respecting capacity via row lock, previous pairing history.
- E2E: `tests/e2e/pairings.spec.ts` — full workspace journey: draft student-first and tutor-first assignment, autosave, capacity block, review dialog with unassigned student, confirm, confirmed-mode reassign/remove/add, history and persistence after reload, pairings list status.

### Commands run and results

| Command                                                                    | Result                      |
| -------------------------------------------------------------------------- | --------------------------- |
| `pnpm prisma migrate deploy` (migration `20261228160141_session_pairings`) | Applied                     |
| `pnpm format:check` / `pnpm lint` / `pnpm typecheck`                       | Passed                      |
| `pnpm test`                                                                | Passed: 24 files, 121 tests |
| `pnpm build`                                                               | Passed                      |
| `NEXT_DIST_DIR=.next-e2e PORT=3100 CI=1 pnpm test:e2e` (production build)  | Passed: 15 tests            |

### Notes / gaps

- Notification delivery on pairing confirmation/changes is deferred to Milestone 8 (history records changes for later notification/audit use).
- Context panels show placeholders for attendance summaries and tutor notes until Milestone 6.
- Confirming requires at least one assigned student (allowed with unassigned students); cancelled sessions cannot be paired.
- Student/tutor-facing pairing views are not built yet (will follow privacy rules).

### Next step

Milestone 6 — Session views, attendance and notes.

## Milestone 4 follow-up — per-day availability and bulk session creation (ADR 0008)

Status: complete (verified locally on 2026-12-28).

### Delivered

- Migration `20261228155021_availability_per_day`: `TutorAvailability` now keyed by `date` (dedupes existing session-linked rows by date); `SessionChangeRequest` gains nullable `sessionId`, `academicYearId` and `availabilityDate` (existing pending availability requests mapped to date/year).
- Availability module/UI updated: day-based selection (`dates`), one checkbox per date showing its sessions and times, per-date change requests, admin overview + tutor status count **available days**; commitment basis confirmed as option A (available days vs `tutorMinSessionsPerMonth`).
- Bulk session creation: `createSessionsBulk` service + validation (date range, weekdays, 1–5 time slots, optional capacity, term bounds, max 200/batch, admin-only), `/admin/sessions/bulk` form with live preview, links from Sessions and Academic Year detail, calendar helpers `enumerateIsoDates` / `weekdayIndexForIsoDate`.

### Tests added

- Unit: updated `tests/unit/availability.test.ts`; new `tests/unit/bulk-sessions.test.ts`.
- Integration: updated `tests/integration/availability.test.ts` (day grouping, day selections, per-date change requests, available-day commitment including a two-session day counting once); new `tests/integration/sessions-bulk.test.ts`.
- E2E: updated `tests/e2e/availability.spec.ts` (two sessions on Thu 1 Oct as one day checkbox; day selection/change request); new `tests/e2e/bulk-sessions.spec.ts` (preview 10 sessions across 5 Thursdays, two slots, list results).

### Commands run and results

| Command                                                                        | Result                      |
| ------------------------------------------------------------------------------ | --------------------------- |
| `pnpm prisma migrate deploy` (migration `20261228155021_availability_per_day`) | Applied                     |
| `pnpm format:check` / `pnpm lint` / `pnpm typecheck`                           | Passed                      |
| `pnpm test`                                                                    | Passed: 22 files, 112 tests |
| `pnpm build`                                                                   | Passed                      |
| `CI=1 pnpm test:e2e` (production build)                                        | Passed: 14 tests            |

### Notes

- A running `pnpm dev` served by an earlier `.next` was stopped during verification; restart `pnpm dev` to pick up the new migration/UI.

## Milestone 4 — Tutor availability and commitment tracking

Status: complete (verified locally on 2026-12-28).

### Delivered

- Prisma migration `20261228153707_tutor_availability`: `TutorAvailabilitySubmission`, `TutorAvailability`, `SessionChangeRequest` (minimal availability-change shape; ADR 0007).
- Availability module: tutor year list, month calendar of configured sessions with selection/pending-request state, draft save, submit (locking), availability change request creation, admin overview (per-tutor submission status, commitment progress, outstanding responses, summary counts), pending change-request listing, `evaluateTutorCommitment` pure helper using year `tutorMinSessionsPerMonth`.
- Tutor UI: `/tutor/availability` with year/month selectors, live selected count, draft/submit actions, read-only submitted view, change request form with pending indicators; `/tutor/dashboard` availability status + commitment card; tutor nav updated.
- Admin UI: `/admin/availability` with year/month selectors, summary cards, tutor submission list with outstanding/below-minimum states, pending availability change requests section; admin nav + dashboard link.
- Rules (ADR 0007): only active tutor memberships and `ACTIVE` years allow saves; submitted availability immutable; change requests require a submitted month, a real difference and no duplicate pending request.

### Tests added

- Unit: `tests/unit/availability.test.ts` (commitment calculation, validation schemas and form boolean parsing).
- Integration (PostgreSQL): `tests/integration/availability.test.ts` (calendar by month, draft save/re-save/dedupe, validation/role/membership/year-state checks, submit locking, change requests, admin overview using settings with configurable minimums, pending request listing).
- E2E: `tests/e2e/availability.spec.ts` (admin creates tutor + membership, sees outstanding overview; tutor saves draft, submits, requests change; admin sees submitted/meets-minimum + pending request).

### Commands run and results

| Command                                              | Result                                                |
| ---------------------------------------------------- | ----------------------------------------------------- |
| `pnpm prisma migrate dev --name tutor_availability`  | Applied migration `20261228153707_tutor_availability` |
| `pnpm format:check` / `pnpm lint` / `pnpm typecheck` | Passed                                                |
| `pnpm test`                                          | Passed: 20 files, 104 tests                           |
| `pnpm build`                                         | Passed                                                |
| `CI=1 pnpm test:e2e` (production build)              | Passed: 13 tests                                      |

### Notes / gaps

- Commitment basis is provisional (submitted availability session count vs `tutorMinSessionsPerMonth`, ADR 0007); revisit once assignments/conducted sessions exist.
- Availability change requests are captured and visible to admins but approval/rejection arrives in Milestone 7.
- Scheduled reminders/notifications for availability arrive in Milestone 8.
- No audit-log records yet (Milestone 9).

### Next step

Milestone 5 — Manual pairing.

## Milestone 3 — Tutor and student management

Status: complete (verified locally on 2026-12-28).

### Delivered

- Prisma migration `20261228152817_tutors_students_enrolments`: `TutorProfile`, `StudentProfile`, `TutorYearMembership`, `StudentEnrolment`; retires `AcademicYearMembership` with data migration (existing tutor rows → tutor profile + membership, existing student rows → student profile + enrolment, roles ensured).
- Access refactor (ADR 0006): year/session access now derives from active tutor memberships and student enrolments via pure policies + participation lookup; admin global access unchanged.
- Tutors module: create tutor with new account or link existing account (adds TUTOR role for Admin+Tutor), update profile, list with search + academic-year filter, get, linkable accounts, add/remove/reactivate year memberships.
- Students module: create profile with optional login (both-or-neither email/password), update profile, list with search + year/grade/English-level/status filters, get, add enrolment (unique per year, starts Trial), discontinue enrolment, pure Trial→Active activation rule using `student_min_sessions`.
- Admin UI: `/admin/tutors` (search/filter list), `/admin/tutors/new` (new vs existing account), `/admin/tutors/[id]` (edit + year memberships); `/admin/students` (search/filter list), `/admin/students/new` (profile + optional login), `/admin/students/[id]` (edit, enrolments, discontinue); nav/dashboard links; year detail participation summary replaces membership manager.
- Shared UI: student status badge, student profile field group; shared validation error flattening for nested fields.

### Tests added

- Unit: `tests/unit/student-domain.test.ts` (Trial→Active threshold, zero-threshold guard, terminal statuses), `tests/unit/milestone3-validation.test.ts` (student/tutor schemas, optional login pairing), updated `academic-year-policies.test.ts`.
- Integration (PostgreSQL): `tests/integration/students.test.ts` (8 tests), `tests/integration/tutors.test.ts` (6 tests), updated `tests/integration/academic-years.test.ts` for enrolment/membership-based access and archived-year read-only checks.
- E2E: `tests/e2e/management.spec.ts` (tutor create/edit/year membership/filter/login + link existing admin account; student no-login profile create/edit/enrol/discontinue/filter), updated `tests/e2e/academic-years.spec.ts` (admin enrols student with login; student sees only enrolled year).

### Commands run and results

| Command                                                                              | Result                                            |
| ------------------------------------------------------------------------------------ | ------------------------------------------------- |
| `pnpm prisma migrate deploy` (migration `20261228152817_tutors_students_enrolments`) | Applied; existing local tutor membership migrated |
| `pnpm format:check` / `pnpm lint` / `pnpm typecheck`                                 | Passed                                            |
| `pnpm test`                                                                          | Passed: 18 files, 95 tests                        |
| `pnpm build`                                                                         | Passed                                            |
| `CI=1 pnpm test:e2e` (production build)                                              | Passed: 12 tests                                  |

### Notes / gaps

- Trial→Active auto-transition is implemented as a domain rule and threshold reader; it will be wired to confirmed attendance in Milestone 6.
- Student login creation is only available when creating a profile; linking a login to an existing no-login profile is deferred pending open decision 4.
- LIFE Group / life-stage tutor fields deferred (open decision 11); guardian/deposit remain optional free text (open decision 10).
- No audit-log records for profile/enrolment/membership changes yet (Milestone 9).
- Tutor availability/commitment progress and pairing history remain placeholders on tutor detail (Milestones 4–5).

### Next step

Milestone 4 — Tutor availability and commitment tracking.

## Milestone 2 — Academic years, terms and session calendar

Status: complete (verified locally on 2026-12-28).

### Delivered

- Prisma migration `20261228151412_academic_years_terms_sessions_memberships`: `AcademicYear`, `AcademicYearSettings` (defaults 7 / 2 / 2 / 80), `AcademicTerm`, `Session`, `AcademicYearMembership` (ADR 0005).
- Time/calendar helpers (`src/shared/time/calendar.ts`): strict ISO date/time validation, UTC date-only conversion, business-timezone (`Asia/Hong_Kong`) month/day, 12-hour time range formatting, month add/range, Sunday-first 6-week calendar grid.
- Academic-years module: create/update/list/get years, year settings + status, membership-aware access policies (`canAccessAcademicYear`, `assertCanWriteAcademicYear`), term create/delete/list with within-year/no-overlap/linked-session guards, membership add/remove/list with role matching and reactivation.
- Sessions module: create/update/get/list with capacity defaulting, year/term date validation, statuses, filters (year, status, from/to dates), admin-only mutations, membership-scoped reads for non-admins.
- Admin UI: nav updates; `/admin/academic-years` (create + list); `/admin/academic-years/[id]` (update details/settings/status, terms, memberships, sessions); `/admin/sessions` (list with filters grouped by date + month calendar view with prev/next); `/admin/sessions/new`; `/admin/sessions/[id]` (details + edit).
- Student UI: `/student/academic-years` read-only list scoped to active memberships; student nav updated.
- Shared form helpers (`ActionFormState`, field-error extraction, Zod field-error flattening for nested settings paths).

### Tests added

- Unit: `tests/unit/calendar.test.ts`, `academic-year-policies.test.ts`, `milestone2-validation.test.ts`.
- Integration (PostgreSQL): `tests/integration/academic-years.test.ts` — defaults/duplicates/validation, settings/status updates, date-shrink protection, terms (within-year, overlap, duplicate, linked delete guard), sessions (default/custom capacity, same-date multiples, time order, year/term bounds, non-admin forbidden, filters), memberships (role match, duplicate, removal/reactivation, scoped year/session visibility), historical-year write rejection with read access preserved.
- E2E: `tests/e2e/academic-years.spec.ts` — admin creates year/settings/term/status via UI; creates two sessions same date, edits one, verifies list + calendar; links student membership and verifies student sees only their year.

### Commands run and results

| Command                                                                    | Result                        |
| -------------------------------------------------------------------------- | ----------------------------- |
| `pnpm prisma migrate dev --name academic_years_terms_sessions_memberships` | Applied migration to local DB |
| `pnpm format:check`                                                        | Passed                        |
| `pnpm lint`                                                                | Passed                        |
| `pnpm typecheck`                                                           | Passed                        |
| `pnpm test`                                                                | Passed: 14 files, 70 tests    |
| `pnpm build`                                                               | Passed                        |
| `CI=1 pnpm test:e2e` (production build)                                    | Passed: 10 tests              |

### Notes / gaps

- Term editing is delete + recreate; term deletion is blocked when sessions reference it.
- Session detail shows placeholders for pairings/attendance/notes/change requests (later milestones).
- Session cancellation is a status; full cancellation workflow arrives in Milestone 7.
- No audit-log records for year/term/session/membership changes yet (Milestone 9).
- Membership/profiles reconciliation planned for Milestone 3 (ADR 0005).

### Next step

Milestone 3 — Tutor and student management.

## Milestone 1 — Identity, roles and authorization

Status: complete (verified locally on 2026-12-28).

### Delivered

- Identity module (`src/modules/identity/`): role codes (`ADMIN`, `TUTOR`, `STUDENT`), role helpers, Zod validation, Argon2id password hashing (`@node-rs/argon2`), `createUser`, `listUsers`, `authenticateUser` (with dummy-hash timing mitigation and `ACTIVE` account check).
- Auth.js v5 beta Credentials provider (`src/shared/auth/auth.ts`, `auth.config.ts`), JWT session carrying `userId`, route handler at `app/api/auth/[...nextauth]/route.ts`.
- Server-side authorization helpers (`getCurrentActor`, `requireAuthenticatedUser`, `requireRole`, `requireRoleForPage`); roles/status loaded from DB per request.
- Login rate limiter (`src/shared/auth/rate-limit.ts`) keyed by IP + email.
- Safe callback URL sanitizer (`src/shared/auth/safe-redirect.ts`).
- Pages: `/login` (email/password form, error/success states), `/admin/dashboard`, `/admin/users` (list + create-account form), `/tutor/dashboard`, `/student/dashboard`; `/` redirects signed-in users to their role home.
- Admin-only API `POST /api/admin/users` (401 unauthenticated, 403 non-admin, 201 created, validation errors).
- Middleware convenience redirect for visitors without a session cookie (not the security boundary; layouts and handlers enforce).
- Seed script creates roles and an initial admin from `SEED_ADMIN_EMAIL` / `SEED_ADMIN_PASSWORD`.
- Docs updated: ADR 0002 accepted, env example, compose, CI seed step, README.

### Tests added

- Unit: `tests/unit/roles.test.ts`, `password.test.ts`, `identity-schemas.test.ts`, `rate-limit.test.ts`, `safe-redirect.test.ts`.
- Integration (PostgreSQL): `tests/integration/identity.test.ts` — admin-only creation, multi-role, hashed storage, normalization, duplicate conflict, authentication success/failure/deactivated, admin-only listing.
- E2E (Playwright): `tests/e2e/identity.spec.ts` — unauthenticated page/API protection, wrong-password error, admin creates tutor → tutor login → admin area denied → admin API 403, dual Admin+Tutor access, sign-out.

### Commands run and results

| Command                                                             | Result                       |
| ------------------------------------------------------------------- | ---------------------------- |
| `pnpm install` (`next-auth@5.0.0-beta.32`, `@node-rs/argon2@2.2.2`) | Passed                       |
| `pnpm db:seed`                                                      | Passed; seeded admin account |
| `pnpm format:check`                                                 | Passed                       |
| `pnpm lint`                                                         | Passed                       |
| `pnpm typecheck`                                                    | Passed                       |
| `pnpm test`                                                         | Passed: 10 files, 39 tests   |
| `pnpm build`                                                        | Passed                       |
| `CI=1 pnpm test:e2e` (production build)                             | Passed: 7 tests              |

### Notes / gaps

- No new Prisma migration needed; Milestone 0's `User`/`Role`/`UserRole` tables are used.
- Typed routes experimental flag removed from `next.config.ts` to keep `tsc --noEmit` independent of generated `.next/types`.
- In-memory login rate limiting is per process; shared limiter deferred to Phase 1.
- Account deactivation UI and password reset are Phase 1; deactivated accounts are already rejected at sign-in.
- No audit log entry for account creation yet (audit events land with Milestone 9).

### Next step

Milestone 2 — Academic years, terms and session calendar.

## Milestone 0 — Repository and engineering foundation

Status: complete (verified locally on 2026-12-28).

### Delivered

- Next.js 15 (App Router) + React 19 + TypeScript 5.9 strict application skeleton at repository root (ADR 0001).
- Tailwind CSS v4 with SHINE brand palette tokens (`app/globals.css`).
- Zod environment validation (`src/config/env.ts`) with `.env.example`.
- Structured logging with pino and redaction (`src/shared/logging/logger.ts`).
- Typed application error hierarchy + safe error payloads and HTTP helper (`src/shared/errors/app-error.ts`, `src/shared/http/error-response.ts`).
- Prisma 6 PostgreSQL schema for base identity tables (`User`, `Role`, `UserRole`), initial migration `prisma/migrations/20261228144511_init`, and seed for `ADMIN`/`TUTOR`/`STUDENT` roles.
- Shared Prisma client singleton (`src/shared/database/prisma.ts`).
- `GET /api/health` returning status + business timezone; welcome page.
- Vitest setup with unit tests (`env`, `errors`, `logger`) and PostgreSQL integration tests (`tests/integration/database.test.ts`).
- Playwright setup with smoke tests (`tests/e2e/smoke.spec.ts`).
- Dockerfile (Node 20 + Prisma + Next) and Docker Compose (PostgreSQL + web).
- GitHub Actions CI (PostgreSQL service; install, generate, migrate, lint, format, typecheck, unit/integration tests, build, Playwright).
- Prettier, ESLint flat config, updated `.gitignore` (docs no longer ignored), README.

### Commands run and results

| Command                                              | Result                                                    |
| ---------------------------------------------------- | --------------------------------------------------------- |
| `pnpm install`                                       | Passed                                                    |
| `pnpm db:validate`                                   | Passed (schema valid)                                     |
| `pnpm prisma migrate dev --name init`                | Applied `20261228144511_init` to local `shine_tutoring`   |
| `pnpm db:seed`                                       | Passed                                                    |
| `DATABASE_URL=...shine_tutoring_test pnpm db:deploy` | Applied migration from clean database                     |
| `pnpm format:check`                                  | Passed                                                    |
| `pnpm lint`                                          | Passed                                                    |
| `pnpm typecheck`                                     | Passed                                                    |
| `pnpm test`                                          | Passed: 4 files, 15 tests (unit + PostgreSQL integration) |
| `pnpm build`                                         | Passed                                                    |
| `CI=1 pnpm test:e2e` (against production build)      | Passed: 2 tests                                           |

### Notes / gaps

- Docker is not installed on the development machine, so `docker compose up` and the `Dockerfile` build were not executed locally; Compose and CI config are written and should be verified on a Docker-capable host.
- Local PostgreSQL 16 was installed via Homebrew (`postgresql@16`) and started manually with `pg_ctl` (not as a login service) to run migrations/tests. Databases: `shine_tutoring` (dev), `shine_tutoring_test`.
- Prisma emits a deprecation warning for `package.json#prisma` seed config; migrate to `prisma.config.ts` before Prisma 7.
- Next.js 16, TypeScript 7, Prisma 7/8, ESLint 10 are available but held back to versions verified for this stack; upgrade deliberately later.
- No auth/login yet (Milestone 1).

### Next step

Milestone 1 — Identity, roles and authorization (per `docs/implementation-plan.md` §8 and ADR 0002).
