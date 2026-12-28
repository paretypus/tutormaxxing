# 0005 — Milestone 2 provisional choices (memberships, sessions, dates)

Status: Accepted (provisional defaults — §1 superseded by ADR 0006; retained for history)
Date: 2026-12-28
Related: `docs/implementation-plan.md` §3.1, §3.2, §6.2, §16; `docs/ui_ux_fuctional_spec.md` §22

The implementation plan approves provisional defaults for un-designed details. These choices are isolated so they can be changed without rewriting everything.

## 1. Year-access membership model

- `AcademicYearMembership` (`academicYearId`, `userId`, `membershipType` `TUTOR`|`STUDENT`, `status` `ACTIVE`|`INACTIVE`) is the canonical year-participation/access link for Milestone 2.
- Admins have global access without membership rows.
- Tutors/students only see years with an `ACTIVE` membership whose `membershipType` matches one of their roles.
- Removing a membership sets it `INACTIVE` (record preserved); re-adding the same user/type reactivates it.
- Adding a membership requires the user to hold the matching role (`TUTOR` or `STUDENT`).
- Milestone 3 replaced this model: `AcademicYearMembership` is retired and year access derives from `TutorYearMembership` and `StudentEnrolment` (see ADR 0006).

## 2. Academic-year lifecycle

- Statuses: `DRAFT`, `ACTIVE`, `ARCHIVED`. Admins can change status through the year edit form (final lifecycle transitions still open).
- Non-admin writes to a year are only allowed when status is `ACTIVE`; `DRAFT`/`ARCHIVED` years are read-only for tutors/students. Admins retain full access to all years.
- Implemented in `src/modules/academic-years/domain/policies.ts` (`canAccessAcademicYear`, `assertCanWriteAcademicYear`).

## 3. Session date and time storage

- `Session.date` is a calendar date stored as PostgreSQL `DATE` via Prisma `@db.Date`; date-only helpers convert to/from `YYYY-MM-DD` in UTC to avoid host-timezone drift.
- `startTime`/`endTime` are zero-padded 24-hour `HH:mm` strings; validation requires `endTime > startTime`.
- Each session stores `timezone` (inherited from the year, default `Asia/Hong_Kong`). Display uses the business timezone.
- Same-day sessions only. Sessions crossing midnight remain open decision 9; add support only if approved.

## 4. Session scheduling rules

- Session date must fall within the academic year's start/end dates.
- Optional linked term must belong to the same academic year, and the session date must fall within that term's dates.
- Terms must fall within the academic year and cannot overlap each other.
- Multiple sessions per date are allowed; identical date/start time is not blocked (parallel sessions not prohibited).
- Capacity defaults to the year's `sessionDefaultCapacity` when omitted on creation; per-session capacity overrides it.
- Term deletion is blocked while sessions reference it; reassign sessions first. Term editing is delete + recreate for now.

## 5. Calendar and timezone helpers

- `src/shared/time/calendar.ts` owns ISO date/month arithmetic (UTC date math), business-timezone month/day (`Asia/Hong_Kong`), time formatting, and the 6-week Sunday-first month grid for the admin calendar.
