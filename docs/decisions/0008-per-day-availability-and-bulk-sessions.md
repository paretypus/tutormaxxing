# 0008 — Availability per day and bulk session creation

Status: Accepted
Date: 2026-12-28
Related: supersedes ADR 0007 §1/§3/§4 in part; `docs/implementation-plan.md` §3.1, §3.3, §6.3; UI feedback from product owner

## Context

The product owner confirmed two workflow changes before Milestone 5 (pairing):

1. Availability should be submitted **per day**, not per session. On Thursdays SHINE runs two sessions; being available on a date means the tutor is available for both sessions that day.
2. Creating many sessions one at a time is cumbersome (e.g. weekly sessions across two time slots).

## Decisions

### 1. Availability is per calendar date

- `TutorAvailability` stores `date` (`@db.Date`) instead of `sessionId`; unique `(submissionId, date)`. A row means the tutor is available for that date.
- Selectable dates are dates that have at least one configured session in the academic year/month. Saving validates every selected date belongs to the chosen month and has at least one configured session.
- **Being available on a date covers all sessions scheduled that date** (e.g. both Thursday sessions). Pairing in Milestone 5 will treat a tutor available on a date as eligible for any session on that date.
- The availability UI shows one checkbox per date with its session count and time ranges (e.g. "2 sessions: 5:00 PM – 6:30 PM, 7:00 PM – 9:00 PM").
- **Monthly commitment basis (confirmed option A):** count available **days** in the submitted availability against `tutorMinSessionsPerMonth`. A day with two sessions counts as one available day. Draft selections do not count toward the minimum; the admin overview still shows draft day selections for visibility.
- **Availability change requests are per date:** `SessionChangeRequest` now supports `academicYearId` and `availabilityDate` with nullable `sessionId` for `AVAILABILITY_CHANGE` requests. Requests are validated against the submitted availability for that month, must differ from the current state, and allow at most one pending request per tutor/date. Admin pending list shows the date (and times only if a session is linked). Approval/rejection remains Milestone 7.
- Existing data migration: session-linked availability rows were mapped to session dates and deduped per submission/date; existing pending availability change requests were mapped to their session's date and academic year with `sessionId` cleared.

### 2. Bulk session creation

- Added `/admin/sessions/bulk` (linked from Sessions and Academic Year detail) with a "Create multiple sessions" flow.
- Inputs: academic year, optional term, start/end date, weekday checkboxes (convenience filter only), 1–5 time slots (`startTime`/`endTime`), optional capacity (blank = year default), status (default `PLANNED`).
- A live preview lists the generated count (`sessions × dates`), date chips, and warnings for incomplete slots or dates outside the academic year.
- Server-side `createSessionsBulk` validates: date range within academic year; at least one matching weekday in range; all generated dates within the selected term when a term is chosen; maximum 200 sessions per batch; non-admin forbidden.
- Every generated session is a normal explicit `Session` row (no recurrence entity), created in one transaction. Duplicate date/time rows remain allowed (consistent with single-session creation).
- On success, admin lands on `/admin/sessions?academicYearId=<id>`.

## Consequences

- Pairing (Milestone 5) queries availability by session date rather than session id.
- Commitment wording in UI refers to "available days" counted against the configured minimum sessions.
- Change request schema gains optional `academicYearId`/`availabilityDate` fields reused by Milestone 7.
- Bulk creation is a convenience layer over explicit sessions; editing individual sessions stays unchanged.
