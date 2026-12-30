# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

Admin, Tutor, and Student are co-equal primary users of SHINE Tutoring.

- **Admin** runs programme operations: users, academic years, sessions, enrolments, availability oversight, pairings, attendance overrides, change-request review, and operational reporting. Admins have full access to all academic years.
- **Tutor** manages their own availability, sees assigned sessions, records per-student attendance and notes, and submits schedule-change requests. Tutors often work on a phone around session days. Volunteer tutors are university students or working professionals.
- **Student** accesses their own permitted academic-year information, sessions, and attendance. Students cannot see tutor-private notes or internal admin notes.

An account may hold more than one role, such as Admin and Tutor. A SHINE administrator creates accounts; there is no public self-registration.

## Product Purpose

SHINE Tutoring is the internal operations system for SHINE, a free community tutoring programme of Harvest Mission Community Church in Kwun Tong, Hong Kong. Admins, tutors, and students use it to coordinate academic years, sessions, tutor availability, pairings, attendance, session notes, and schedule changes in one place.

Success means the programme can run a term with explicit statuses, preserved history, and each role able to complete its job without inventing unresolved policy.

## Positioning

This product is an internal SHINE operations tool. It is a signed-in management system for SHINE's own programme. SHINE-specific rules a neighbouring product could not truthfully copy include year-scoped participation, per-day tutor availability covering every session on that date, admin-confirmed pairings, term attendance compliance, and cancellation that requires the tutor to confirm agreement from SHINE leads.

## Operating Context

- Programme operations run in `Asia/Hong_Kong`. Display dates and times in that timezone.
- The 2026 poster describes the January–May 2027 programme: free community tutoring, English-medium sessions, subjects English, Mathematics, Physics, Chemistry, and Biology, with Thursday evening slots at Harvest Mission Community Church, 觀塘開源道79號 鱷魚恤中心 2202室. Session weekdays and times remain configured per academic year.
- Admins work across dashboards, pairing workspaces, attendance, and change-request queues.
- Tutors submit availability for configured session dates, log sessions, and request availability changes.
- Students check their own records after signing in with an admin-created account. Whether every student profile must have login credentials remains an open decision.
- Source documents: `docs/ui_ux_fuctional_spec.md`, `docs/implementation-plan.md`, `docs/business-rules.md`, `docs/architecture.md`, `docs/data-model.md`, and `docs/decisions/`.

## Capabilities and Constraints

MVP capabilities in the current app include academic years and terms, sessions (including bulk creation), tutor and student management, per-day availability, manual pairing, attendance and notes, and availability-based change requests.

Confirmed constraints:

- Admin-created accounts only; login is email and password.
- Accounts and profiles persist across academic years; participation and operational records are year-scoped. Historical tutor and student records are read-only.
- Preserve academic-year, attendance, pairing, and note history.
- Keep per-year settings configurable (capacity, tutor monthly minimum, student minimum sessions, attendance percentage). Do not hardcode weekdays, term dates, capacity, commitments, or thresholds.
- Availability is submitted per calendar date. Being available on a date covers all sessions that date.
- After availability submission, changes go through the change-request workflow.
- Marking a date unavailable requires a mandatory checkbox confirming the tutor has spoken with and obtained agreement from SHINE leads.
- Tutor notes are private to tutors and admins; students never see them.
- Admin attendance overrides take precedence and remain visible.
- A 1:1 student-to-tutor pairing is a target indicator, never a hard block. Session capacity is enforced.
- Official schedule changes happen only after admin approval.

Not yet delivered: Milestone 8 notifications and background worker; Phase 1 homework, reports, password reset, account deactivation, automated pairing, and replacement-tutor suggestion.

Open decisions in `docs/decisions/0004-open-decisions.md` stay unresolved, including term setup, risk thresholds, reminder hours, student account policy, student session-detail scope, availability deadlines, midnight-crossing sessions, notification recipients, guardian/deposit fields, and LIFE Group fields.

Terminology: Admin, Tutor, Student; Trial / Active / Discontinued; academic year; term; session; pairing; availability; change request; SHINE leads.

## Brand Commitments

- Product name: SHINE Tutoring.
- Binding visual reference: `docs/2026 Shine Tutoring.png`, a bilingual Chinese/English programme poster. Do not claim exact colour extraction from the poster.
- Spec identity direction: friendly, welcoming, educational, and professional. Keep data-heavy pages clean and calm.
- Public programme contact on the poster: hk.hmccglobal.org and hk@hmccglobal.org. The app itself is signed-in operations.

## Evidence on Hand

- Promotional poster: `docs/2026 Shine Tutoring.png`
- Product specs and decision records under `docs/`
- Local seeded admin account for development only
- No testimonials, case studies, press quotes, or real student/tutor personal data on hand. Do not fabricate them.

## Product Principles

1. Serve Admin, Tutor, and Student as co-equal users of one programme system.
2. Make operational status explicit: what needs attention, what is complete, and what action is available.
3. Preserve history and require approval for official schedule changes.
4. Keep programme rules configurable; leave unresolved policy undecided.
5. Design phone-first operational workflows, with desktop as enhancement.

## Accessibility & Inclusion

From the confirmed UI spec: readable text, clear labels, keyboard access, visible focus, comfortable touch targets, and status cues that do not rely on colour alone. Forms explain validation errors next to the field. Mobile core workflows avoid horizontal scrolling. No named WCAG conformance level has been established.
