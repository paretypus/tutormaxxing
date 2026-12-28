# 0010 — Milestone 6 attendance, session notes and term compliance

Status: Accepted
Date: 2026-12-28
Related: `docs/implementation-plan.md` §3.6, §6.5, §8 (Milestone 6); `docs/ui_ux_fuctional_spec.md` §6–8, §13

## 1. Attendance and notes data model

- `Attendance` unique per `(sessionId, studentEnrolmentId)`: `status` (`PRESENT`/`ABSENT`), `source` (`TUTOR`/`ADMIN`), `markedByUserId`, `markedAt`, `isAdminOverride`, timestamps.
- `AttendanceAuditEvent` records every attendance create/change: `previousValue` (nullable), `newValue`, `actorUserId`, `createdAt`.
- `StudentSessionNote` unique per `(sessionId, studentEnrolmentId, tutorProfileId)` with optional `covered`, `progress`, `followUp`, `handover` fields and `createdAt`/`updatedAt`. Rows are stored only when at least one field has non-whitespace content; clearing all fields deletes the row. This keeps "notes required" tracking per student log simple: a student log is notes-complete when a non-empty note row exists for the tutor/session/student.
- `AdminSessionNote` is a separate session-level note (`sessionId`, `authorUserId`, `content`, timestamps). Admins can add admin notes; tutor notes are never edited in place.

## 2. Attendance rules

- Tutors log per-student attendance and optional notes from a dedicated log form for their confirmed assigned students only (`SessionAssignment` status `CONFIRMED` for that tutor and session).
- Saving a log always writes attendance for each submitted entry (present checkbox checked → `PRESENT`, unchecked → `ABSENT`) unless an admin override exists. Notes are all optional; attendance can be saved with blank notes (log marked "Notes required") and reopened later, including for past sessions.
- **Admin override precedence:** `overrideAttendanceAsAdmin` sets attendance to `ABSENT`, `source = ADMIN`, `isAdminOverride = true` for a student actively paired to the session (confirmed assignment). Once set, tutor log saves leave attendance untouched (tutor cannot overwrite or clear the override) but may still update notes. The UI disables the attendance checkbox and explains the override; admins see the override visibly (`Absent (admin override)`) and cannot accidentally revert it via the override action (button hidden).
- **Concurrency:** tutor log saves and admin overrides lock the session row (`SELECT ... FOR UPDATE`) in their transactions so overrides and attendance writes serialize.
- Cancelled sessions cannot be logged or overridden.
- Tutor writes require the academic year to be `ACTIVE` and the tutor to have an active `TutorYearMembership`; historical years are read-only for tutors. Admins retain access to all years (cancelled sessions still blocked).

## 3. Trial-to-Active automation

- Confirmed attendances = effective `Attendance` rows with `status = PRESENT` for the enrolment, across non-cancelled sessions in the enrolment's academic year (admin override to absent is stored as `ABSENT`, so it does not count).
- After tutor logs and admin overrides, the domain rule `evaluateStudentStatusOnConfirmedAttendance` is evaluated with the academic year's `studentMinSessions` setting. `TRIAL` enrolments automatically become `ACTIVE` at or above the threshold. `ACTIVE`/`DISCONTINUED` are never changed automatically; `studentMinSessions = 0` disables auto-activation.
- The log save response reports newly activated student names so the tutor UI can display `Moved to Active: ...`.

## 4. Term attendance compliance (provisional interpretation)

- Per academic term for an enrolment:
  - Consider sessions in the enrolment's academic year whose `date` is within the term's `startDate..endDate` and whose status is not `CANCELLED`.
  - **Late-added sessions:** a session is excluded from compliance if its creation date in `Asia/Hong_Kong` is strictly after the term start date (`session.createdAt` local date > `term.startDate`). Such sessions keep operational attendance records and appear in student attendance records flagged as excluded from compliance. This is the provisional interpretation of "sessions added after the term starts"; sessions created on or before the term start date are eligible.
  - `eligibleSessions` = non-cancelled, non-late sessions; `attendedSessions` = eligible sessions with effective attendance `PRESENT`.
  - `requiredAttendances = ceil(eligibleSessions * attendanceRequiredPercentage / 100)`; `attendancePercentage = round(attended / eligible * 100)`; `meetsRequirement = attended >= requiredAttendances`. Zero eligible sessions → `0%`, `0/0`, meets requirement true.
- Cancelled sessions are excluded from the denominator (and numerator). Late-added sessions are excluded from both numerator and denominator while their operational attendance remains stored/visible.
- Compliance is computed by date range within the term (a session does not have to have `termId` set to count), because sessions may be configured with explicit dates and no term link. Terms should not overlap (enforced in Milestone 2).
- Students do not join partway through a term (business rule; no join-date proration is implemented).

## 5. Access and privacy

- **Tutors** only see sessions with an active confirmed assignment to them and only their assigned students. Previous logs for a student they are assigned to are visible for handover context (including notes from other tutors). Tutor notes are private to tutors and admins; students never receive tutor/admin notes from any student-facing service.
- **Admins** can view all sessions, attendance records (including who marked them and override status), tutor notes (read-only), and add separate admin notes; can override attendance to absent and add admin notes.
- **Students** see their own attendance progress (percentage + attended/required + eligible count) per year/term, their own assigned sessions with tutor names, and operational session attendance records (including late-added sessions flagged as excluded). No tutor or admin notes are exposed.

## 6. UI routes

- Tutor: `/tutor/dashboard` (next upcoming session with View session / Log session, availability card), `/tutor/sessions` (Upcoming Sessions), `/tutor/past-sessions` (Past Sessions with missing-log counts), `/tutor/sessions/[id]` (session details, per-student attendance/notes/previous logs), `/tutor/sessions/[id]/log` (full-screen mobile log form with optional note prompts).
- Admin: `/admin/attendance` (session attendance summaries + missing notes), enhanced `/admin/sessions/[id]` (attendance & notes summary, per-student records/read-only tutor notes/admin override button, admin notes section + add note form).
- Student: updated `/student/dashboard` (next upcoming session with assigned tutor, attendance progress % and attended/required), `/student/sessions`, `/student/attendance` (term summaries + session records + late-added flags).

## 7. Notifications deferred

- Missing-notes reminders (10 PM session date, 18 hours later if still missing, end-of-month) are implemented with the background worker/notifications in Milestone 8. Missing-log tracking is now derivable per student log from `Attendance` + `StudentSessionNote` and used for admin/tutor missing-note indicators.
