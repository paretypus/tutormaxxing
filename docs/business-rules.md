# SHINE Tutoring — Business Rules

Consolidated confirmed rules for implementation. Authoritative sources: `docs/implementation-plan.md` and `docs/ui_ux_fuctional_spec.md`. Unresolved items are collected at the end and must not be invented.

Business timezone: `Asia/Hong_Kong`.

## 1. Roles and accounts

- Roles: Admin, Tutor, Student. One account may hold multiple roles (e.g. Admin + Tutor).
- Admin-created accounts only; no public self-registration.
- Login: email + password.
- Accounts and profiles persist across academic years; participation/status/sessions/attendance/notes are year-scoped.
- Admins have full access to all years. Tutors/students access only years they participated in; their historical records are read-only.
- One account can be both Admin and Tutor.

## 2. Academic years, terms, sessions

- Admin creates academic year: unique name, start date, end date.
- Configurable per-year settings: `sessionDefaultCapacity` (7), `tutorMinSessionsPerMonth` (2), `studentMinSessions` (2), `attendanceRequiredPercentage` (80). None hardcoded in logic/UI.
- Terms exist and attendance compliance is measured per term. Term configuration is admin-managed (open decision on defaults/count).
- Sessions: real date + start/end time + capacity + status. Multiple sessions per date allowed. No fixed weekday recurrence.
- Default session capacity 7, shared across all proficiency groups. Configurable.
- Preserve all historical records under their academic year.

## 3. Students

- Profile fields: name, grade, school, phone, English level (`Basic` / `Functional English` / `English-medium Classes (EMI)`), guardian name and contact, deposit status/info.
- Year-specific status: `Trial`, `Active`, `Discontinued`.
- New enrolment starts `Trial`.
- Automatically becomes `Active` after `student_min_sessions` confirmed attendances (initial 2).
- Admin can mark `Discontinued`.
- Students do not join partway through a term.
- No duplicate enrolment in the same academic year.
- Do not infer status from profile creation date or unconfirmed attendance.

## 4. Tutors

- Profile + year membership.
- Admins can be tutors.
- No hardcoded group leads / language-coverage assignments; any coverage rule must be configurable.
- LIFE Group / life-stage fields only if product owner confirms (open decision 11).

## 5. Tutor availability

- Tutors select individual configured sessions (actual date/time), not weekday templates.
- Availability is submitted and confirmed; drafts allowed before and autosaved.
- After submission, availability cannot be silently edited; a change is a rescheduling request routed through the change-request approval workflow.
- Monthly commitment minimum: `tutor_min_sessions` (initial 2/month), configurable. Calculation basis is open decision 8.
- Admins can see: submitted availability, outstanding submissions, commitment progress, tutors below minimum.

## 6. Manual pairing

- Admin-only, session-scoped workspace within an academic year.
- Tutors grouped Not assigned / Already assigned, sorted alphabetically; include already-assigned tutors (multiple students per tutor allowed).
- Both student-first and tutor-first assignment flows.
- 1:1 ratio is an indicator/target, never a hard block or extra confirmation.
- Capacity enforced (distinct active students across all groups); re-check at commit in a transaction; block with explanation when full.
- Draft autosave and restore; explicit Save draft; no notifications on draft save.
- Confirm pairings shows review summary (assigned students, tutor counts, capacity usage, unassigned students) and permits confirmation with unassigned students. Unassigned students get no placeholder tutor and no notification.
- On confirm: finalise + notify assigned tutors and students.
- Editing confirmed pairings saves immediately, notifies affected users, records actor/time, preserves history.
- Context panels show permitted history (previous pairings, relevant attendance, tutor notes visible to admins only). History read-only and preserved.
- Removing a student from a draft does not delete enrolment/history.

## 7. Attendance and notes

- Tutor records per-student attendance and optional notes via a dedicated full-screen mobile form.
- Notes prompts (all optional): what was covered; progress/understanding; areas needing follow-up; handover notes.
- Attendance can save with empty notes → log marked Notes required/incomplete; reopenable including past sessions.
- Notes are per student per tutor/session; private to tutors and admins; never visible to students.
- Admin can mark a student absent (override) — takes precedence; tutor cannot overwrite; UI makes override visible.
- Admins never edit tutor notes in place; admins add separate admin notes.
- Preserve note authorship and timestamps.
- Missing-note tracking/reminders are per student log.
- Tutors can view previous logs for students they are permitted to access; admins view all; past sessions accept missing logs.

## 8. Attendance compliance

- Target 80% per academic term.
- Required attendances = `ceil(eligible_sessions * 0.8)`.
- Cancelled sessions excluded from denominator.
- Sessions added after term start excluded from both numerator and denominator of compliance; their operational attendance is still stored and visible.
- Display both percentage and attended/required count.
- Students do not join partway through a term.

## 9. Cancellation and rescheduling

- Tutors submit requests for upcoming sessions.
- Submitted availability changes follow the same request workflow.
- Reschedule requires proposed date/time + reason; optional replacement-tutor suggestion (selection/suggestion is Phase 1).
- Cancellation requires a reason/optional info plus a **mandatory checkbox** confirming the tutor has spoken with and obtained agreement from SHINE leads. Cannot submit without it.
- If cancellation/change would drop the tutor below monthly minimum: show informational warning; never block submission.
- Notice period computed from request submission time to original session time.
- Risk flags: short notice, repeated rescheduling, scheduling conflicts; thresholds configurable (open decision 2).
- Admin review queue: original slot, proposed slot, notice window, reason, replacement tutor if supplied, recent reschedule history; highlights risk indicators.
- Admin approves/rejects; can add admin note; marks flags reviewed/resolved.
- Official schedule changes only after approval. Rejection leaves schedule unchanged.
- Preserve request, decision, actor, timestamp, original session details, change history.
- No student-initiated slot swaps.

## 10. Notifications

Channels: email, in-app, Web Push (VAPID). All scheduled times in `Asia/Hong_Kong`. Jobs idempotent.

| Event                               | Trigger                                                                                                                             |
| ----------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------- |
| Upcoming session reminder 1 (tutor) | preceding Sunday (Sunday session → one week earlier)                                                                                |
| Upcoming session reminder 2 (tutor) | 24 hours before session                                                                                                             |
| Tutor availability reminder         | 14 days before next month                                                                                                           |
| Tutor availability follow-up        | 7 days before next month ONLY if tutor is below minimum commitment (not solely because submission outstanding)                      |
| Missing notes reminder 1            | 10 PM on session date                                                                                                               |
| Missing notes reminder 2            | 18 hours after session, only if still missing                                                                                       |
| Missing notes month-end             | end of month for outstanding notes                                                                                                  |
| Schedule-change notifications       | on request submission and admin decision, to relevant affected users                                                                |
| Admin operational alerts            | relevant operational exceptions                                                                                                     |
| Pairing confirmation                | assigned tutors and students                                                                                                        |
| Pairing changes                     | affected tutors and students                                                                                                        |
| Student notifications               | in-app for cancellations, rescheduling, assigned tutor changes, important admin announcements; important session changes also email |
| Announcements                       | admin-targeted audiences, with preview/confirmation + delivery status/history                                                       |

Excluded:

- Student upcoming-session reminders.
- Assignment notifications on Save draft.
- Notifying unassigned students that they have a tutor.

## 11. UI/UX and accessibility rules

- Mobile-first; desktop progressive enhancement.
- Same navigation system per role with role-specific menu items and server-enforced permissions.
- Brand palette: sky blue `#C6E8FA`, warm yellow `#FFDF59`, royal blue `#0754A5`, charcoal `#171717`, white.
- Every operational screen defines loading, empty (with next action), error (with recovery), success, disabled-with-reason, pending, completed, and overdue/incomplete states where relevant.
- Confirm destructive/irreversible actions; do not add confirmation dialogs to ordinary pairing actions.
- Accessible labels, keyboard nav, visible focus, comfortable touch targets, status not by colour alone, validation errors next to fields.
- Display dates/times in `Asia/Hong_Kong`.
- Admin dashboard date filter defaults to current month; outstanding alerts visible regardless of filter.
- Tutor dashboard shows next upcoming assigned session prominently with View session / Log session actions, commitment progress, notifications, past sessions.
- Student dashboard shows attendance % and attended/required count; never tutor/admin notes.

## 12. Open decisions (do not invent)

1. Academic term setup (number of terms, who configures dates).
2. Risk thresholds (short-notice window, repeated-reschedule count, lookback window).
3. Exact local delivery hour for preceding-Sunday and 24-hour session reminders.
4. Student account policy (does every student profile need login?).
5. Exact student-facing session detail scope.
6. Session-note shape — resolved by UI spec §8.6 as per student/tutor/session (kept for traceability).
7. Monthly tutor commitment calculation basis (available/assigned/approved/conducted).
8. Availability submission deadline and late-submission behaviour.
9. Whether sessions crossing midnight are allowed.
10. Exact recipients for each admin operational alert / change-request event.
11. Detailed guardian/deposit field structure and validation.
12. Whether LIFE Group and life-stage fields are retained.
13. Exact cancellation form optional fields beyond reason + lead-agreement checkbox.
14. Phase 1 account deactivation and password reset policy.

Isolate policy-dependent behaviour behind domain policies/functions and document assumptions in `docs/decisions/`.
