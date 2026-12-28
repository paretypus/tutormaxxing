# SHINE Tutoring — UI/UX and Functional Specification

**Document type:** Product UI/UX and functional behaviour specification  
**Version:** 1.0  
**Status:** Baseline for MVP implementation; incorporates confirmed product decisions through 28 December 2026  
**Audience:** Product owner, developers, AI coding agents, QA  
**Related document:** `SHINE_AI_AGENT_IMPLEMENTATION_PLAN.md`  
**Business timezone:** `Asia/Hong_Kong`

---

## 1. Purpose and precedence

This document translates SHINE Tutoring's confirmed product decisions into implementable screen, interaction, and functional requirements.

Read this document together with the AI Agent Implementation Plan:

- The **Implementation Plan** governs architecture, data model, technical milestones, security, background jobs, testing, and deployment.
- This **UI/UX and Functional Specification** governs user-facing navigation, screen composition, interaction behaviour, and the presentation of business workflows.
- Confirmed business rules in the Implementation Plan remain authoritative where this document does not repeat them.
- Where a decision is marked **Provisional default**, it is a recommended starting point for an un-designed screen, not a newly confirmed business rule. Keep it easy to change and do not let it silently override an existing business rule.
- Where a material rule is unresolved, record it as an open decision rather than inventing behaviour.

The product owner has approved using recommendations as provisional defaults for the remaining UI/UX design so implementation can begin. Revisit only when a decision materially affects workflow, data integrity, permissions, compliance, or notifications.

## 2. Product and user experience principles

### 2.1 Product purpose

SHINE Tutoring is a management system for admins, tutors, and students to coordinate academic years, tutoring sessions, tutor availability, student/tutor assignments, attendance, session notes, schedule changes, homework requests, and notifications.

### 2.2 Roles

- **Admin:** manages users, academic years, sessions, enrolments, availability oversight, pairings, attendance overrides, change requests, announcements, and operational reporting.
- **Tutor:** manages own availability, sees own assigned sessions, records per-student attendance and notes, and submits schedule-change requests.
- **Student:** accesses their own permitted academic-year information, session information, attendance, and relevant notifications.

An account may hold more than one role, such as Admin and Tutor. Admin-created accounts only; no public self-registration.

### 2.3 Experience principles

1. **Mobile-first, desktop-enhanced.** Design phone layouts first. Desktop is a progressive enhancement, not the primary design target.
2. **Operational clarity.** Surface what needs attention, what is complete, and what action is available.
3. **Low-friction tutor workflows.** Make availability, next session, attendance, and notes fast to reach.
4. **Preserve history.** Do not erase or silently overwrite academic-year, attendance, pairing, or note history.
5. **Explicit status.** Distinguish draft, submitted, pending approval, approved, rejected, confirmed, cancelled, incomplete, and overdue states.
6. **Accessible controls.** Use readable text, clear labels, keyboard access, visible focus, adequate touch targets, and accessible status cues that do not rely on colour alone.
7. **Configurable operations.** Do not hardcode weekdays, term dates, capacity, tutor commitments, attendance thresholds, or notification schedules where the product rules call for configuration.

## 3. Brand and visual system

Use the uploaded SHINE Tutoring promotional poster as the visual reference. Do not claim exact brand colour extraction; use the following palette as approximations and tune against the supplied poster during implementation.

### 3.1 Palette direction

- Sky blue: approximately `#C6E8FA`
- Bright warm yellow: approximately `#FFDF59`
- Royal blue: approximately `#0754A5`
- Charcoal/black: approximately `#171717`
- White: `#FFFFFF`

### 3.2 Application styling

- Direction: **Balanced SHINE identity** — friendly, welcoming, educational, and professional.
- Use white and pale-blue workspaces.
- Use royal blue for primary actions, navigation, and important headings.
- Use yellow for highlights, reminders, and selected states.
- Use lightbulb motifs, dotted patterns, and organic shapes sparingly, especially on login/welcome screens, empty states, and onboarding.
- Keep data-heavy pages clean and calm. Avoid a busy school-site appearance.
- Prioritise typography hierarchy, whitespace, clear form grouping, and consistent component behaviour.
- Provide clear success, warning, error, loading, empty, and disabled states.

## 4. Responsive navigation

Use the same overall navigation system for all roles, with role-specific menu items and server-enforced permissions.

### 4.1 Desktop

- Persistent full sidebar.
- Clear current academic-year context where relevant.
- Main content area supports tables, filters, cards, and detailed workspaces.

### 4.2 Mobile

- Compact navigation or mobile menu; a bottom navigation treatment may be used where it improves access to the most frequent tasks.
- Avoid wide tables and horizontal scrolling. Convert tabular information to stacked cards or responsive lists.
- Use comfortable touch targets and sticky bottom actions where appropriate.
- Forms should use full-screen or near-full-screen layouts when the task is substantial.

### 4.3 Suggested role menus

**Admin**

- Dashboard
- Academic Years
- Sessions
- Tutors
- Students
- Availability
- Pairings
- Attendance & Notes
- Change Requests
- Announcements
- Reports (Phase 1)

**Tutor**

- Dashboard
- Availability
- Upcoming Sessions
- Past Sessions
- Change Requests

**Student**

- Dashboard
- My Academic Years
- My Sessions
- My Attendance / Records
- Notifications

The exact student menu can be simplified if the final student-facing scope is narrower. Do not expose tutor-private notes.

## 5. Admin dashboard

### 5.1 Layout and date scope

- Use a balanced dashboard: programme overview statistics plus operational tasks.
- Date filter supports the entire academic year and defaults to the current month.
- Admin can select another month or the full academic year.
- The selected date range applies to programme statistics, attendance summaries, and session lists.
- Outstanding operational alerts remain visible regardless of selected month until resolved. Examples: pending approvals, missing notes, and unresolved operational issues.

### 5.2 Quick actions

Include:

- Create student
- Create tutor
- Create session
- Manage pairings
- Review change requests
- Send announcement

On mobile, render quick actions as compact, easy-to-tap cards or actions.

## 6. Tutor dashboard

- Prominently show the tutor's next upcoming assigned session at the top.
- Include **View session** and **Log session** actions.
- Provide quick access to attendance and notes.
- Show availability submission and monthly commitment progress.
- Show notifications and past sessions.
- If there is no upcoming session, show a helpful empty state and relevant next action.
- Tutors only see their own assignments and permitted year-specific records.

## 7. Student dashboard

- Prominently show attendance progress against the 80% requirement.
- Show both percentage and attended/required count.
- Show the assigned tutor's name alongside the upcoming session when assigned.
- Students can see their own attendance and relevant session information.
- Students cannot see tutor-written private notes or internal admin notes.
- Do not send student upcoming-session reminders in MVP.

## 8. Admin session management

### 8.1 Session overview

Provide both **Calendar** and **List** views with a toggle.

**List view**

- Group sessions by date.
- Show a status indicator on each session.
- Support filters for:
  - Date range
  - Session status
  - Tutor
  - Student
  - Pairing completion status
  - Notes completion status

**Session cards**
Display:

- Date and time
- Capacity
- Assigned tutors
- Assigned student count
- Pairing status
- Attendance status
- Missing session notes indicator

**Mobile card priority**
Prioritise date/time, pairing progress, attendance, and missing notes. Secondary details can be shown on the session detail page.

### 8.2 Session detail page

Tapping a session opens a dedicated details page, not an inline expansion or transient drawer.

Organise the page into clearly separated sections:

1. Session date, time, capacity, and status
2. Tutor/student assignments
3. Pairing history
4. Attendance summary and individual records
5. Tutor session notes
6. Separate admin notes
7. Pending or historical change requests
8. Operational alerts
9. Session change history

### 8.3 Admin actions

Admins can:

- Edit session date and time.
- Edit session capacity.
- Manage student/tutor pairings.
- Mark a student absent (admin override).
- View tutor-submitted notes.
- Add separate admin notes.
- Review rescheduling and cancellation requests.
- Cancel the whole session.
- View session change history.

All actions must be permission-checked server-side and auditable.

### 8.4 Creating sessions

- Admins can create sessions from the session management area.
- Support multiple sessions on the same date.
- Each session has a configured date, start/end time, and capacity.
- Initial capacity default is 7 students, configurable.
- Do not impose a fixed weekday pattern.

### 8.5 Attendance presentation

Show:

- Session attendance summary.
- Individual student attendance records.
- Who recorded each attendance value.
- Whether an admin override exists.
- The effective attendance value.

An admin absence override takes precedence over tutor-recorded attendance. The UI must make the override visible and must not imply that a tutor can reverse it.

### 8.6 Notes presentation

- Tutor notes are per student per tutor/session.
- Tutor notes remain private to tutors and admins.
- Admins must not edit the original tutor-submitted note in place.
- Admins may add a separate admin note.
- Preserve note authorship and timestamps.
- Attendance can be saved without notes; the student log remains incomplete and can be reopened.
- Missing-note status and reminders are tracked per student log, not merely per session.

### 8.7 Cancelled sessions

- Keep cancelled sessions visible with a **Cancelled** status and preserved history.
- Exclude cancelled sessions from the attendance requirement denominator.
- Do not delete cancelled session records.

## 9. Admin pairing workspace — detailed requirements

This section captures the detailed mobile-first pairing decisions confirmed by the product owner.

### 9.1 Entry and session context

- Admin selects an upcoming session from the session overview.
- Pairing workspace is scoped to that session and academic year.
- Show session date/time, capacity, number of assigned students, remaining capacity, and pairing progress.
- Show a clear session-level indicator for the student-to-tutor ratio. The 1:1 ratio is a target/indicator only, never a hard block.

### 9.2 Tutor list

Group tutors into:

1. **Not assigned**
2. **Already assigned**

Within each group, sort tutors alphabetically.

Show all tutors who submitted availability for the selected session, including tutors already assigned to students.

Each tutor card shows:

- Tutor name
- Current student count for this session
- Availability status
- Previous pairing history
- Relevant attendance summary

Do not exclude an already-assigned tutor from the list. Multiple students per tutor are allowed.

### 9.3 Student list

Each student card shows:

- Student name
- Grade
- English proficiency level
- Current pairing status
- Previous tutors
- Relevant attendance summary

Clearly distinguish assigned and unassigned students.

### 9.4 Assignment interactions

Support both assignment directions:

**Student-first**

1. Admin taps a student.
2. Admin selects a tutor.
3. Draft assignment updates.

**Tutor-first**

1. Admin taps a tutor.
2. Admin selects one or more students to add.
3. Draft assignments update.

Multiple students per tutor are allowed without an extra warning or confirmation. The 1:1 ratio is informational only.

### 9.5 Mobile detail panel

- Tapping a student or tutor opens a slide-up panel/drawer.
- Keep the pairing workspace visible underneath.
- Panel displays relevant profile details and history, including previous pairings and relevant attendance/tutor notes.
- Tutor notes are visible to admins but never to students.
- Closing the panel returns the admin to the same workspace position and preserves current draft state.

### 9.6 Capacity and removal

- Enforce configured session capacity.
- If capacity is reached, block an additional student assignment and explain why.
- Admin can remove a student from a draft pairing.
- Removing a student from the pairing draft must not delete or change the student's enrolment or historical records.
- Pairing capacity is shared across proficiency levels.

### 9.7 Draft and confirmation behaviour

Provide two distinct actions:

**Save draft**

- Saves current pairing changes without finalising the assignments.
- Does not send assignment notifications.
- Draft changes autosave and restore when the admin returns.
- Show a clear autosave/saved indicator.
- Explicit Save draft remains available as a deliberate save action.

**Confirm pairings**

- Show a review summary before final confirmation.
- Summary includes assigned students, tutors and their student counts, capacity usage, and unassigned students.
- Allow confirmation even when some students remain unassigned.
- Clearly identify unassigned students; do not create placeholder tutor assignments.
- On confirmation, finalise assignments and automatically notify assigned tutors and students.
- Do not send assignment notifications for draft saves.
- Unassigned students do not receive an assignment notification until assigned.

### 9.8 Editing confirmed pairings

- Admin can directly edit confirmed pairings; do not require reopening the session.
- Save the change immediately.
- Automatically notify affected tutors and students.
- Record every change, including who made it and when.
- Preserve previous assignment history.
- Show a recent change summary in the workspace with access to full history.

### 9.9 Pairing history and privacy

- Admin can inspect both student and tutor previous pairing history.
- Show relevant attendance and tutor-written notes to admins.
- Historical records are read-only and preserved.
- Students must never see tutor-private notes.
- Do not hardcode fixed group leads or named tutor language-coverage assignments. Any coverage indicator must be configurable.

## 10. Tutor availability screen

### 10.1 Tutor experience

- Show upcoming configured sessions for the relevant month.
- Tutor selects individual sessions they are available for.
- Tutor reviews and confirms their selection.
- Submitted availability is saved and visible to admins.
- Show the tutor's monthly commitment progress and configured minimum.
- Sessions are selected by actual configured date/time, not weekday templates.

### 10.2 Changes after submission

- A tutor cannot silently edit already-submitted availability.
- A change to submitted availability is treated as a rescheduling request and follows the Module 9 approval workflow.
- Make the distinction between unsubmitted availability and submitted availability clear.

### 10.3 Admin overview

Show:

- Tutors who have submitted availability.
- Tutors with outstanding availability submissions.
- Tutor monthly commitment progress.
- Tutors who have not met the minimum monthly session requirement.
- Availability against actual configured sessions.

Reminder logic is defined in the Implementation Plan and Notification section; do not substitute “availability outstanding” for the minimum-commitment follow-up condition.

## 11. Student management screen

The exact detailed student-management screen has not been individually designed. Use the following **provisional defaults** to begin implementation, while preserving the confirmed profile and enrolment rules.

### 11.1 Student list

Recommended default:

- Searchable student list.
- Filters for academic year, grade, English proficiency, and year-specific status.
- Compact mobile student cards; responsive table/list on desktop.
- Show name, grade, school, English level, status, and attendance progress where applicable.
- Provide a clear Create student action.

### 11.2 Student profile

Profile fields confirmed:

- Name
- Grade
- School
- Phone
- English level: Basic, Functional English, English-medium Classes (EMI)
- Guardian name and contact
- Deposit information/status

Recommended default:

- Separate persistent profile details from academic-year-specific enrolment details.
- Show year-specific status, sessions, pairings, attendance, and records in an academic-year section.
- Show Trial/Active/Discontinued status prominently.
- Keep historical year records accessible and read-only to the student/tutor as applicable; admins retain full access.

### 11.3 Student status

Confirmed:

- New students default to Trial.
- Trial automatically changes to Active after the configured `student_min_sessions` confirmed attendances; current initial value is 2.
- Admin can mark a student Discontinued.
- Student status is year-specific while core profile persists.

Do not infer a new student's status from profile creation date or unconfirmed attendance.

## 12. Tutor management screen

The exact detailed tutor-management screen has not been individually designed. Use these **provisional defaults**:

- Searchable tutor list with academic-year participation filter.
- Show name, contact number, availability status, and monthly commitment progress.
- Tutor profile separates persistent profile data from academic-year participation.
- Provide a Create tutor action for admins.
- Allow a single account to hold Admin and Tutor roles.
- Show current and historical year participation and pairing history to admins.
- Do not hardcode LIFE Group/life-stage fields as required unless the product owner confirms they remain part of the final profile schema; they appear in the original flow source but are not a confirmed current core field list in the latest product decisions.

## 13. Session notes and attendance entry

### 13.1 Tutor workflow

- Provide a prominent Log session action from the tutor dashboard and session details.
- Use a dedicated full-screen mobile form.
- Display session details and the tutor's assigned student(s).
- Each student has an independent attendance record and notes record.

### 13.2 Per-student form

For each student:

- Attendance checkbox/status.
- Optional prompt: What was covered?
- Optional prompt: Student's progress/understanding.
- Optional prompt: Areas needing follow-up.
- Optional prompt: Handover notes.

All note prompts are optional. Tutors may save attendance without completing notes.

### 13.3 Incomplete notes

- Attendance may be saved even when notes are blank.
- Mark that student's log as **Notes required** / incomplete.
- Tutor can reopen and complete the notes later, including for past sessions.
- Track reminder status per student log.
- Reminders: 10 PM after the session, again 18 hours after the session if still missing, and end-of-month missing-log reminder. Use `Asia/Hong_Kong`.

### 13.4 Historical logs

- Tutor can view previous logs for a student they are permitted to access.
- Admin can view all permitted tutor logs.
- Student cannot view tutor-private notes.
- Past sessions can accept missing logs.

## 14. Rescheduling and cancellation screens

### 14.1 Tutor request entry

- Tutor opens an upcoming session and selects Reschedule or Cancel.
- Submitted availability changes use the same rescheduling request workflow.
- Request includes reason, original slot, proposed slot where applicable, notice period, and relevant replacement-tutor information.
- Reschedule fields that are required by the business workflow must be validated before submission.
- Cancellation requires a mandatory checkbox confirming the tutor has spoken with and obtained agreement from SHINE leads.
- Show a clear warning if cancellation would put the tutor below the configured monthly minimum commitment.
- Warning does not block submission.
- After required checkbox, tutor may submit; admin review remains mandatory.

### 14.2 Admin review queue

- Provide a review queue for pending requests and flagged events.
- Show original slot, proposed slot, notice window, reason, replacement tutor if supplied, and relevant recent rescheduling history.
- Highlight risk indicators such as short notice, repeated rescheduling, and scheduling conflicts.
- Admin approves or rejects requests.
- Official schedule changes occur only after admin approval.
- Preserve the request, decision, actor, timestamp, and change history.

### 14.3 Phase 1

Replacement tutor selection/suggestion is Phase 1. Do not silently implement automated replacement assignment in MVP.

## 15. Notifications and announcements

### 15.1 Channels

- Email
- In-app notifications
- Web Push using VAPID

Use the configured timezone `Asia/Hong_Kong` for scheduled notification timing. Notification jobs must be idempotent.

### 15.2 MVP notification events

- Upcoming session reminders to tutors: preceding Sunday and 24 hours before each session.
- Rescheduling/cancellation notifications.
- Monthly tutor availability reminder: 14 days before next month.
- Availability follow-up: 7 days before next month only if tutor has not met the minimum monthly session requirement. Do not send solely because availability submission is outstanding.
- Missing session notes at 10 PM after the session.
- Second missing-note reminder 18 hours after the session if still incomplete.
- End-of-month missing session notes reminder.
- Admin operational alerts.
- Pairing confirmation: notify assigned tutors and students.
- Changes to confirmed pairings: notify affected tutors and students.
- Students receive in-app notifications for session cancellations, rescheduling, assigned tutor changes, and important admin announcements.
- Important session changes also send email.

### 15.3 Announcements

Admin can target:

- All students
- All tutors
- Students in a selected academic year
- Tutors in a selected academic year
- Selected individual students and/or tutors

Provide:

- Audience selector
- Preview and confirmation before sending
- Delivery status
- Announcement history
- In-app delivery and optional/configurable email

Homework request notifications are Phase 1.

### 15.4 Excluded notifications

- Student upcoming-session reminders are excluded.
- Do not send assignment notifications on Save draft.
- Do not notify unassigned students that they have a tutor.

## 16. Homework requests

Phase 1 only.

- One combined homework request per student per session.
- Request supports one or more subjects and multiple topics/questions.
- Subjects: English, Mathematics, Physics, Chemistry, Biology.
- Student selects a specific session and describes the topics/questions.
- Assigned tutor can view requests before the session.
- Admin has an overview of requests.
- Photo/document attachments and request status tracking are Phase 2.

## 17. Admin reporting and operational overview

### 17.1 MVP dashboard information

- Programme overview statistics.
- Upcoming session overview.
- Tutor availability and commitment summary.
- Missing session notes overview.
- Student attendance monitoring.
- Attendance display includes percentage and attended/required count.
- Outstanding operational alerts remain visible irrespective of selected dashboard date filter.

### 17.2 Later phases

- Phase 1: attendance risk warnings, attendance/session reports, CSV and Excel exports.
- Phase 2: academic-year summary.

## 18. Status, empty, error, and confirmation states

Every operational screen must define:

- Loading state
- Empty state with a useful next action
- Error state with retry or recovery guidance
- Success feedback
- Disabled state with reason
- Pending state
- Completed state
- Overdue/incomplete state where relevant

Confirm destructive or irreversible actions, such as cancelling a session or discontinuing a student. Do not use confirmation dialogs for every ordinary assignment action; keep pairing fast.

## 19. Data visibility and privacy rules

- Tutors see only their own relevant year participation, assigned sessions, and permitted student records.
- Students see only their own relevant academic-year records and session information.
- Students do not see tutor notes or admin notes.
- Admins can access all academic years and historical records.
- Tutor/student historical records are read-only outside active/current operational contexts, according to the access rules in the Implementation Plan.
- A student's removal from a draft pairing does not remove enrolment or history.
- Pairing, attendance override, session change, and request decision history must be preserved.
- Enforce all access restrictions server-side; client-side menu hiding is not security.

## 20. Accessibility and usability acceptance criteria

- All form controls have visible labels and accessible names.
- Keyboard navigation works for navigation, dialogs, menus, forms, and data actions.
- Focus is visible and follows a logical order.
- Touch targets are comfortable on mobile.
- Status is communicated by text/icon as well as colour.
- Forms explain validation errors next to the relevant field.
- Important actions are not distinguished by colour alone.
- Mobile screens avoid horizontal scrolling for core workflows.
- Sticky action bars do not obscure content or device safe areas.
- Confirm dialogs and slide-up panels are accessible and dismissible with clear controls.

## 21. MVP / Phase 1 / Phase 2 scope guardrails

Do not pull future-phase functionality into MVP without explicit approval.

**MVP includes (among other requirements in the Implementation Plan):**

- Academic-year and individual session configuration
- Accounts, roles, and access control
- Tutor availability and admin overview
- Student/tutor management
- Manual pairing workspace
- Session management
- Attendance and per-student tutor notes
- Reschedule/cancel requests and admin approval
- Required notifications and admin announcements
- Admin dashboard and operational alerts

**Phase 1 includes:**

- Copy previous academic year and holiday/cancellation management
- Password reset and account deactivation
- Automated pairing
- Pairing history views if not already needed for MVP operations (the pairing workspace may show the relevant available history in accordance with confirmed UI decisions; do not build a separate advanced analytics feature)
- Past-session enhancements/search/history beyond MVP needs
- Homework requests and their notifications
- Attendance risk warnings, reports, CSV/Excel export
- Replacement tutor selection/suggestion
- Attendance/notes audit trail enhancements beyond the mandatory operational history

**Phase 2 includes:**

- Homework attachments and request status tracking
- Academic-year summary

Where the Implementation Plan gives a more precise scope label, follow that plan unless superseded by a later explicit product-owner decision.

## 22. Open decisions to keep visible

The following decisions remain open in the related Implementation Plan and must not be silently invented if they affect implementation:

1. Academic term setup: number of terms per year and who configures term dates.
2. Risk thresholds: short-notice threshold, repeated-reschedule count, and lookback window.
3. Exact local delivery hour for preceding-Sunday and 24-hour session reminders.
4. Student account policy: whether every student profile must have login credentials immediately.
5. Exact student-facing session detail scope beyond confirmed attendance and session information.
6. Monthly tutor commitment calculation basis (e.g. assigned/approved/conducted sessions) must be made consistent.
7. Availability submission deadline and late-submission behaviour.
8. Whether sessions crossing midnight are allowed.
9. Exact recipients for each admin operational alert.
10. Detailed guardian/deposit field structure and validation.
11. Whether the original LIFE Group and life-stage fields are retained in the tutor profile.
12. Final student profile and tutor profile field validation requirements.

Do not block unrelated foundation work on these decisions. Isolate policy-dependent behaviour and seek product-owner approval before implementing irreversible or user-visible assumptions.

## 23. Implementation handoff instructions

The AI coding agent should:

1. Read the full `SHINE_AI_AGENT_IMPLEMENTATION_PLAN.md` and this document before implementation.
2. Inspect the repository and report the current state before making broad changes.
3. Follow the milestone sequence in the Implementation Plan.
4. Use TDD: write tests first (RED), implement the smallest passing change (GREEN), then refactor.
5. Keep domain rules in services/domain modules, not UI components.
6. Validate inputs at runtime and enforce permissions on the server.
7. Use transactions for multi-record changes that must be atomic.
8. Ensure autosave, notification, and scheduled-job behaviour is resilient and idempotent.
9. Preserve academic-year history and audit records.
10. Run tests, typecheck, lint, and relevant end-to-end tests; report actual results.
11. Never delete or weaken tests to obtain a passing result.
12. Never claim a feature, migration, test, or deployment succeeded unless actually verified.
13. Keep this specification and the Implementation Plan in sync when an approved product decision changes.

### Recommended first implementation task

Begin with the repository assessment and foundation milestone described in the Implementation Plan. Do not attempt to build all screens in one pass. Once foundation and identity are stable, implement the academic-year/session foundation, then role-specific workflows in milestone order.
