# 0007 — Milestone 4 availability and commitment tracking

Status: Accepted (provisional defaults; §1/§3/§4 superseded by ADR 0008 — availability is per day and commitment counts available days)
Date: 2026-12-28
Related: `docs/implementation-plan.md` §3.3, §3.8, §6.3, §16 (open decisions 6, 8, 9); `docs/ui_ux_fuctional_spec.md` §10, §22

## 1. Submission model

- Availability is per **tutor profile + academic year + calendar month** (`TutorAvailabilitySubmission`, unique on `(academicYearId, tutorProfileId, month)`).
- A submission has status `DRAFT` (editable) or `SUBMITTED` (locked). Selected sessions are stored as `TutorAvailability` rows linked to actual configured `Session` ids; presence of a row (`available = true`) means the tutor selected that session.
- Tutors select sessions by actual configured date/time within the chosen month; no weekday templates.
- Only tutors with an active `TutorYearMembership` for the academic year can view/save availability for it.
- Availability can only be saved/submitted when the academic year status is `ACTIVE`; `DRAFT`/`ARCHIVED` years are read-only for availability (`ForbiddenError`).
- All selected session ids must belong to the chosen academic year and fall within the chosen month's calendar dates.
- Drafts can be saved repeatedly; submitting replaces the selection and sets `submittedAt`. Once `SUBMITTED`, further draft/submit attempts are rejected (`ConflictError`) — no silent edits.

## 2. Month selection and UI defaults

- Months available for selection are the distinct `YYYY-MM` values of configured sessions in the academic year.
- Default month when none is requested: next month in `Asia/Hong_Kong` if it has configured sessions, otherwise the earliest month with configured sessions, otherwise next month (empty state).
- Default academic year for a tutor: most recently started active membership (`startDate` descending). Admin overview defaults to the most recent year.
- Tutor dashboard shows availability status and commitment progress for the default year/month and links to the Availability screen.

## 3. Monthly commitment basis (provisional — open decision 8)

- Provisional definition: a tutor's monthly commitment in a month is the number of sessions in their **submitted** availability submission for that month, compared against the academic year's `tutorMinSessionsPerMonth` setting (default 2).
- Draft or unsubmitted selections do not count toward meeting the minimum; the admin overview still shows the draft selected count for visibility.
- Outstanding submission = no `SUBMITTED` submission for the month (covers `NONE` and `DRAFT`).
- This basis will be revisited once assignments/conducted sessions exist (Milestones 5–6); the pure helper is `evaluateTutorCommitment` so the policy is easy to change.

## 4. Changes after submission

- Submitted availability is read-only. A tutor can create a `SessionChangeRequest` with `type = AVAILABILITY_CHANGE`, `requestedAvailability` (true = wants to be available, false = wants to be unavailable) and a required reason.
- Requests are only allowed if the tutor has a `SUBMITTED` submission for the session's month and the year is `ACTIVE`; the request must differ from the current submitted state; at most one `PENDING` availability change request per tutor/session.
- The admin Availability screen lists pending availability change requests (read-only). Approval/rejection and applying the requested change are part of Milestone 7's change-request workflow.
- `SessionChangeRequest` is created in this milestone with the minimal fields needed for availability changes (`sessionId`, `requestedByUserId`, `type`, `status`, `requestedAvailability`, `reason`); Milestone 7 extends it with proposed slots, admin review fields, notices and risk flags.

## 5. Notifications

- Availability reminders (14 days before next month, 7-day follow-up only when below minimum) and change-request notifications are implemented with the background worker in Milestone 8 using this milestone's data model and commitment helper.
