# 0011 — Milestone 7 cancellation and rescheduling workflow

Status: Accepted
Date: 2026-12-28
Related: `docs/implementation-plan.md` §3.7, §6.6, §8 (Milestone 7); `docs/ui_ux_fuctional_spec.md` §14; ADR 0008 (availability change requests)

## 1. Data model extensions

- `SessionChangeRequest` now carries full workflow fields: `proposedDate`, `proposedStartTime`, `proposedEndTime`, `leadAgreementConfirmed`, `noticeMinutes`, `commitmentWarningTriggered`, `originalSessionSnapshot` (JSON snapshot of date/start/end/status/capacity/termId/academicYearId), `reviewedByUserId`, `reviewedAt`, `adminNote`.
- `SessionChangeRiskFlag`: `changeRequestId`, `ruleCode`, `severity`, `details`, `status` (`OPEN`/`REVIEWED`/`RESOLVED`), `reviewedByUserId`, `reviewedAt`, timestamps.
- `SessionHistory`: preserves official session changes (`CANCELLED`/`RESCHEDULED`) with `beforeData`, `afterData`, `actorUserId`, `createdAt`.
- `AcademicYearSettings` gains nullable risk configuration: `riskShortNoticeHours`, `riskRepeatedCount`, `riskRepeatedWindowDays`. Defaults are `null` (rules disabled) — no thresholds are invented. Risk settings are configurable in the database; an admin UI for them is pending (open decision 2).

## 2. Tutor request rules

- Tutor change and cancellation requests are **based on availability**, not on individual sessions. The tutor Availability screen is the single entry point:
  - For a submitted availability month, the "Request an availability change" form lets the tutor choose a date (with sessions configured in that month), a requested change (`Mark as unavailable` / `Mark as available`) and a reason. Availability changes use the same admin review queue and approval workflow.
  - **Marking a date unavailable is a cancellation request:** it requires a mandatory checkbox confirming the tutor has spoken with and obtained agreement from SHINE leads. It also displays a warning when the selected date's removal would leave the tutor with fewer confirmed assigned sessions in that calendar month than `tutorMinSessionsPerMonth`; the warning is stored (`commitmentWarningTriggered`) and never blocks submission. The checkbox remains mandatory regardless of the warning.
  - Requesting "Mark as available" does not require the cancellation checkbox or warning.
  - A tutor can only request changes against a `SUBMITTED` availability submission for an active academic year/membership; requests must differ from the current availability state and only one pending request per date is allowed.
- Session-specific "Request reschedule"/"Request cancellation" actions are not shown in tutor session pages; those session change request pages were removed. (Backend admin review still supports legacy `RESCHEDULE`/`CANCELLATION` request types if present.)
- **Notice period** (on session-change requests) is calculated as `floor((original session start in Asia/Hong_Kong − submission time) / 60000)` using `businessDateTimeToUtc`. Availability change requests do not compute a session notice period.
- **Minimum-commitment warning** for availability cancellations counts the tutor's confirmed assigned sessions in the same calendar month (distinct non-cancelled sessions, by session date) excluding sessions on the selected date; if that remaining count is below `tutorMinSessionsPerMonth`, the request is flagged with the warning.
- **Reschedule/session-level API:** legacy service functions for session reschedule/cancellation requests remain for admin review compatibility/tests; they are not exposed in the tutor UI. No student-initiated slot swaps exist; students are rejected server-side.
- Replacement-tutor suggestions remain Phase 1 and are not implemented.

## 3. Admin review queue

- `/admin/change-requests` lists pending requests sorted by relevant date (session/availability date, then creation), plus reviewed history. Each card shows: type, tutor, original slot, proposed slot (reschedule), notice period, reason, lead-agreement confirmation, minimum-commitment warning indicator, risk flags, recent cancellation/reschedule requests by the same tutor, and admin note.
- Admins approve or reject with an optional admin note; `reviewedByUserId`/`reviewedAt` are recorded. Review is locked per request (`SELECT ... FOR UPDATE`); double review is a conflict.
- **Approval effects (only after approval):**
  - `CANCELLATION`: sets `Session.status = CANCELLED`; records `SessionHistory` (before snapshot → after) and keeps assignments and history. Original session details remain on the request snapshot and session history.
  - `RESCHEDULE`: re-validates the proposed slot against academic-year/term bounds, updates session `date`/`startTime`/`endTime`, and records `SessionHistory` `RESCHEDULED` with before/after data.
  - `AVAILABILITY_CHANGE`: applies the requested availability to the tutor's submitted month submission (`available = true` upsert, or mark row `available = false`); requires the submission still in `SUBMITTED` state.
  - **Approved unavailability (cancellation) removes confirmed pairings on that date:** when an approved `AVAILABILITY_CHANGE` marks a tutor unavailable for a date on/after today (`Asia/Hong_Kong`), the tutor's `CONFIRMED` assignments on non-cancelled sessions on that date in that academic year are set to `REMOVED` (rows preserved; `SessionAssignmentHistory` records `REMOVED` entries with the reviewing admin as actor). Past dates and cancelled sessions are not touched. Freed capacity becomes available for re-pairing, and the tutor no longer sees those sessions in upcoming/past lists or session pages (the official session itself is not cancelled).
- **Rejection** leaves the session and availability untouched; the decision, note, actor and time are preserved on the request.
- Admin session detail now shows a **Session change history** section from `SessionHistory`.

## 4. Risk flag framework

- Flags are evaluated when a tutor submits a `RESCHEDULE` or `CANCELLATION` request (availability changes do not create flags):
  - `SHORT_NOTICE` — only when `riskShortNoticeHours` is configured (> 0) and `noticeMinutes < riskShortNoticeHours * 60`.
  - `REPEATED_RESCHEDULING` — only when `riskRepeatedCount` and `riskRepeatedWindowDays` are configured (> 0); flags when the count of the tutor's cancellation/reschedule requests created within the lookback window (including the current request) is `>= riskRepeatedCount`.
  - `SCHEDULING_CONFLICT` — always evaluated for reschedules: flags when the proposed slot overlaps (time interval) another non-cancelled session in the same academic year where the tutor has a `CONFIRMED` assignment.
- Admins manage flag status (`OPEN` → `REVIEWED` → `RESOLVED`) with reviewer/time recorded; flags are shown in both pending and history cards and to tutors with rule label + status.

## 5. Out of scope / deferred

- Student-initiated slot swaps do not exist; students are rejected server-side.
- Replacement-tutor suggestion/selection is Phase 1 and not implemented.
- Notification delivery on request submission/decision is implemented with the notification worker in Milestone 8; all request/decision data is stored for later notification/audit use.
- Risk thresholds UI is pending product-owner approval; thresholds stay disabled (`null`) by default.
