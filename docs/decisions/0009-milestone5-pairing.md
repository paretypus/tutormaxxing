# 0009 — Milestone 5 manual pairing workspace

Status: Accepted
Date: 2026-12-28
Related: `docs/implementation-plan.md` §3.5, §6.4, §8 (Milestone 5); `docs/ui_ux_fuctional_spec.md` §8.2, §9

## 1. Pairing data model

- `SessionAssignment` stores active and historical pairing rows with status `DRAFT`, `CONFIRMED`, or `REMOVED`, plus `createdByUserId`, `createdAt`/`updatedAt`.
- A partial unique index (`session_assignments_active_student_session_key`) enforces at most one active (`DRAFT` or `CONFIRMED`) assignment per student per session.
- `SessionAssignmentHistory` records `CONFIRMED`, `ASSIGNED`, and `REMOVED` events with session, student enrolment, tutor profile, actor user and timestamp.
- Confirmed assignments are never deleted: removal/reassignment sets the old row to `REMOVED`, preserving history. Draft rows are replaced when saving a draft.
- **Concurrency:** every pairing mutation locks the session row (`SELECT ... FOR UPDATE`) inside its transaction before validating capacity/writing, so concurrent confirmed assignments cannot exceed session capacity. Covered by an integration test racing two assignments at capacity.

## 2. Eligibility rules

- **Tutors:** active `TutorYearMembership` in the session's academic year, active user account, and a `SUBMITTED` availability submission for the session's month containing `available = true` for the session's calendar date (per-day availability, ADR 0008). Being available on a date makes the tutor eligible for **all** sessions on that date.
- **Students:** `StudentEnrolment` in the session's academic year with status `TRIAL` or `ACTIVE`; `DISCONTINUED` students are excluded and rejected server-side.
- **Capacity:** total active (DRAFT or CONFIRMED) students for the session cannot exceed `Session.capacity`; capacity is shared across all proficiency levels/English levels.
- Cancelled sessions cannot be paired (`Cancelled sessions cannot be paired`).
- No hardcoded group leads, language coverage rules, or fixed tutor mappings.

## 3. Draft and confirmation workflow

- A session is in **draft mode** until it has any `CONFIRMED` or `REMOVED` assignment rows (so removing every confirmed student keeps the session in confirmed mode).
- **Draft mode:** interactions update the draft set; every add/remove/reassign autosaves the complete draft list via `savePairingDraft` (replaces the session's DRAFT rows in a transaction). An explicit **Save draft** button is also provided. Draft state restores when returning to the workspace. No notifications are produced for drafts.
- **Confirm pairings:** review dialog shows assigned students + tutors, tutor counts, capacity usage and unassigned students. Confirmation is allowed with unassigned students but requires at least one assigned student. Confirming converts DRAFT rows to CONFIRMED and writes `CONFIRMED` history entries in one transaction.
- **Confirmed mode:** editing saves immediately per action — assigning a new student creates a `CONFIRMED` row + `ASSIGNED` history; changing tutor marks the old row `REMOVED`, creates a new `CONFIRMED` row and records `REMOVED` + `ASSIGNED`; removing marks the row `REMOVED` + `REMOVED` history. Draft saves/confirm attempts after confirmation are rejected. Capacity and eligibility rules apply identically.
- Multiple students per tutor are allowed without warning; the student-to-tutor ratio is displayed as an informational indicator only (1:1 target never blocks).
- Recent change summary shows the latest 5 history entries with an expandable full history list.

## 4. Workspace UI

- `/admin/pairings` lists sessions with pairing status (`Not started`/`Draft`/`Confirmed`) and assigned counts.
- `/admin/sessions/[id]/pairings` is the mobile-first workspace: session summary (capacity, remaining, ratio), Students list (assigned/unassigned badges), Tutors grouped `Already assigned` / `Not assigned` alphabetically, slide-up detail panels for students and tutors containing profile details, assignment controls in both directions, previous pairing history, and placeholders for attendance/notes.
- Tutors panel supports adding one or more unassigned students (tutor-first flow); students panel supports assigning to/changing tutor (student-first flow).
- Panels keep the workspace mounted underneath and preserve draft state; Esc/backdrop/Close dismiss.

## 5. Deferred items

- **Notifications:** confirmation and confirmed-change notifications are not yet delivered — notification storage/delivery arrives in Milestone 8. The workspace text notes notifications are pending infrastructure. Pairing history records every confirmed change for later notification/audit use.
- **Attendance summary & tutor notes** in context panels are placeholders until Milestone 6.
- **Tutor/student-facing views** of pairings are not built yet (students never see tutor notes; future views will follow privacy rules).
