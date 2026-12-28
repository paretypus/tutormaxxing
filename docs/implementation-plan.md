# SHINE Tutoring — AI-Agent Implementation Plan

**Document type:** Developer implementation blueprint  
**Product:** SHINE Tutoring management system  
**Status:** Baseline plan for MVP implementation, with Phase 1 and Phase 2 roadmap  
**Primary audience:** AI coding agents (including DeepSeek), developers, technical reviewers  
**Timezone for business scheduling:** `Asia/Hong_Kong`

---

## 1. Purpose and instructions for the implementation agent

This document is the implementation source of truth for building SHINE Tutoring. The agent should read it completely before changing code.

The goal is to produce a reliable, maintainable tutoring-management web application. Implement the MVP first. Do not silently implement Phase 1 or Phase 2 features as part of the MVP.

### 1.1 Mandatory agent behaviour

Before implementation:

1. Inspect the repository, existing code, package manager, environment files, and current tests.
2. Identify what already exists. Do not overwrite working code or replace the architecture without explaining why.
3. Read this plan fully and create a task checklist from the relevant milestone.
4. Identify ambiguities or conflicts. Do not invent business rules that change user-visible behaviour.
5. Propose a concise implementation sequence before making broad structural changes.

During implementation:

- Use **test-driven development (TDD)**: RED → GREEN → REFACTOR.
- Write or update tests before implementing each behaviour.
- Keep business rules in the domain/service layer, not scattered through UI components.
- Use TypeScript strict mode and validate all external input at runtime.
- Enforce authorization on the server for every protected operation. Hiding a button is not authorization.
- Use database transactions for multi-record operations that must succeed or fail together.
- Make scheduled jobs idempotent so retries do not send duplicate notifications or apply duplicate changes.
- Preserve historical academic-year data.
- Do not hardcode configurable business settings or recurring weekdays.
- Do not seed production with real personal information.
- Do not delete, weaken, skip, or rewrite tests merely to make a change pass.
- Do not claim a test, migration, deployment, or feature succeeded unless it was actually run and verified.

After each milestone:

1. Run the relevant unit, integration and end-to-end tests.
2. Run type checking and linting.
3. Report files changed, migrations added, commands run, actual results, known gaps and next steps.
4. Update this plan's implementation status or create a separate progress log.

If the repository's existing architecture materially differs from this plan, explain the difference and recommend a safe adaptation before proceeding.

### 1.2 Scope labels

- **MVP:** Required for the first usable production release.
- **Phase 1:** Build after MVP is stable.
- **Phase 2:** Later enhancement.
- **Engineering foundation:** Required to build and operate the system safely, even if not a user-facing feature.

---

## 2. Product summary

SHINE Tutoring manages academic years, tutors, students, configured tutoring sessions, tutor availability, tutor/student pairings, attendance, session notes, cancellation/rescheduling workflows and operational notifications.

### Roles

- **Admin:** manages the system and has full access to all academic years and historical records.
- **Tutor:** manages own availability, sees own assigned sessions and submits session notes, attendance and schedule-change requests.
- **Student:** accesses their own relevant academic-year information and records.

A single account can hold more than one role, such as Admin and Tutor.

### Core architectural principle

A login account is persistent and is not recreated every academic year. User profiles persist. Participation and operational records are scoped to an academic year.

A tutor or student can participate in multiple academic years. Tutors and students can access only academic years in which they participated; their historical records are read-only. Admins have full access to all years.

---

## 3. Confirmed business rules

These rules are requirements, not optional implementation suggestions.

### 3.1 Academic years and sessions

1. Admins create academic years with a name, start date and end date.
2. Admins configure actual session dates. Do not assume a fixed weekday such as Thursday.
3. Each date can have a configurable number of sessions.
4. Each session has a configured start/end time and capacity.
5. Initial default capacity is **7 students per session**.
6. Capacity is shared across all proficiency groups, not seven per group.
7. Session capacity is configurable.
8. Academic-year settings must be configurable and stored, not hardcoded in UI or service logic.
9. Preserve historical records under the academic year to which they belong.
10. Phase 1 supports copying relevant configuration from the previous academic year and holiday/cancellation management.

### 3.2 Accounts and roles

1. Admins create accounts. There is no public self-registration.
2. Login uses email and password.
3. One account may have multiple roles.
4. Accounts and core profiles persist across academic years.
5. Academic-year memberships and year-specific participation/statuses are separate records.
6. Admins have full access across all years.
7. Tutors and students can access only years in which they participated.
8. Historical records are read-only for tutors and students.

### 3.3 Tutors and availability

1. Tutors select individual configured sessions for which they are available.
2. Availability is associated with the actual session, not a recurring weekday.
3. Tutors confirm and submit their availability.
4. After submission, changing availability is a rescheduling request and must follow the Module 9 approval workflow. Do not provide a silent edit path.
5. Initial minimum tutor commitment is **2 sessions per month**, configurable.
6. Admins can see submitted availability, outstanding submissions and whether tutors meet the monthly minimum.
7. Send the monthly availability reminder **14 days before the next month**.
8. Send the availability follow-up **7 days before the next month only if the tutor has not met the minimum monthly session requirement**.
9. Do not send that follow-up solely because availability has not been submitted if the minimum has already been met.

### 3.4 Students and proficiency

Student profile fields:

- Name
- Grade
- School
- Phone
- English proficiency level
- Guardian name
- Guardian contact
- Deposit status

English proficiency values:

- Basic
- Functional English
- English-medium Classes (EMI)

Student status is academic-year-specific:

- Trial
- Active
- Discontinued

1. New student enrolments start as Trial.
2. After the configured number of confirmed attendances, automatically change Trial to Active.
3. Initial `student_min_sessions` is **2 confirmed attendances**, configurable.
4. Admins can mark a student Discontinued.
5. Students do not join partway through a term.

### 3.5 Pairing

1. MVP pairing is manual and performed by admins.
2. Admin selects a session, views eligible students and available tutors, pairs them and saves.
3. Preferred ratio is 1:1, but this is a target/indicator, not a hard restriction.
4. A tutor may be assigned multiple students if necessary.
5. Enforce the session's total student capacity.
6. Admins retain freedom to allocate pairings.
7. Do not hardcode named group leads or fixed group-to-tutor mappings.
8. Any future language-coverage or allocation rule must be configurable.
9. Automated pairing is Phase 1, not MVP.

### 3.6 Attendance and notes

1. Tutors submit session notes and record student attendance.
2. Tutors can view previous notes for a student they are tutoring.
3. Tutors can submit missing notes for past sessions.
4. Admins can mark a student absent.
5. An admin attendance override takes precedence over tutor attendance and cannot be overwritten by a tutor.
6. Attendance compliance target is **80% per academic term**.
7. Required attendance is rounded up: `ceil(eligible_sessions * 0.8)`.
8. Cancelled sessions are excluded from the denominator.
9. Sessions added after the term starts are excluded from both the numerator and denominator of the compliance calculation.
10. Operational attendance records for late-added sessions are still stored and visible in normal records.
11. Students do not join partway through a term.
12. Display both attendance percentage and attended/required count.

Examples:

- 12 eligible sessions → 10 required attendances.
- 10 eligible sessions → 8 required attendances.

### 3.7 Cancellation and rescheduling

1. Tutors can submit rescheduling and cancellation requests for upcoming sessions.
2. A change to submitted availability also follows this request workflow.
3. Admin review and approval is required before the official schedule changes.
4. Rescheduling requires a proposed date/time and a reason. The tutor may optionally suggest a replacement tutor.
5. Cancellation requires a reason/optional supporting information as designed in the UI, plus a mandatory confirmation checkbox.
6. **Every cancellation requires the tutor to confirm by checkbox that they have spoken with and obtained agreement from SHINE leads.**
7. If cancellation would put the tutor below the monthly minimum, show a warning.
8. The warning is informational and must not block request submission.
9. The mandatory checkbox is still required regardless of minimum commitment.
10. The system calculates notice period from request submission time to the original session time.
11. Record request details and history.
12. Flag risk conditions such as short notice, repeated rescheduling and scheduling conflicts.
13. Admin can review, approve/reject, add an admin note and mark a flag reviewed/resolved.
14. Do not implement student-initiated slot swaps.
15. Replacement tutor suggestion/selection support is Phase 1.

### 3.8 Notifications

Supported channels:

- Email
- In-app
- Web Push using VAPID

All scheduled times use `Asia/Hong_Kong`.

MVP notification rules:

| Notification                     | Trigger                                                             |
| -------------------------------- | ------------------------------------------------------------------- |
| Upcoming session reminder 1      | Preceding Sunday                                                    |
| Upcoming session reminder 2      | 24 hours before the session                                         |
| Tutor availability reminder      | 14 days before next month                                           |
| Tutor availability follow-up     | 7 days before next month, only if tutor is below minimum commitment |
| Missing notes reminder 1         | 10 PM on the session date                                           |
| Missing notes reminder 2         | 18 hours after session, only if notes are still missing             |
| Missing notes month-end reminder | End of month for outstanding notes                                  |
| Schedule-change notifications    | Request submission and admin decision, to relevant affected users   |
| Admin operational alerts         | Relevant operational exceptions                                     |

For a Sunday session, the preceding-Sunday reminder is sent on the Sunday one week before.

Excluded:

- Student upcoming-session reminders.

Phase 1:

- Homework request notifications.

### 3.9 Homework requests

Not MVP.

Phase 1:

- Student submits a request linked to a specific session.
- Subject is one of English, Mathematics, Physics, Chemistry or Biology.
- Student describes the topic/question.
- Assigned tutor can view requests before the session.
- Admin can view an overview.
- Send notifications.

Phase 2:

- File/photo attachments.
- Request status tracking.

### 3.10 Dashboards and reporting

MVP admin dashboard:

- Upcoming sessions
- Tutor availability and monthly commitment
- Missing session notes
- Student attendance monitoring

Phase 1:

- Attendance risk warnings
- Attendance/session reports
- CSV and Excel exports

Phase 2:

- Academic-year summary

### 3.11 Explicit exclusions and non-goals

Do not implement these in MVP:

- Public self-registration
- Automated tutor/student pairing
- Student-initiated slot swaps
- Student upcoming-session reminders
- Homework request workflow
- Homework attachments/status tracking
- Fixed weekly weekday assumptions
- Hardcoded group leads or tutor allocations

---

## 4. Recommended technology stack

Use the following stack unless the repository already has a sound, working equivalent and the change is justified.

| Layer                | Recommendation                                                             |
| -------------------- | -------------------------------------------------------------------------- |
| Web framework        | Next.js (App Router)                                                       |
| UI                   | React                                                                      |
| Language             | TypeScript, strict mode                                                    |
| Backend              | Next.js Route Handlers + modular application/service layer                 |
| Database             | PostgreSQL                                                                 |
| ORM/migrations       | Prisma                                                                     |
| Validation           | Zod                                                                        |
| Authentication       | Auth.js or another maintained email/password solution; document the choice |
| Password hashing     | Argon2id or bcrypt with secure parameters                                  |
| Styling              | Tailwind CSS                                                               |
| Component primitives | Accessible component library, e.g. shadcn/ui                               |
| Unit tests           | Vitest                                                                     |
| Browser/E2E tests    | Playwright                                                                 |
| Background jobs      | PostgreSQL-backed queue, e.g. pg-boss                                      |
| Email                | Provider adapter behind an application interface                           |
| Web Push             | VAPID-compatible Web Push implementation                                   |
| Logging              | Structured application logs                                                |
| Deployment           | Docker and Docker Compose                                                  |
| CI                   | GitHub Actions or equivalent                                               |

### 4.1 Important technology decisions

- Keep the backend in the same repository as Next.js, but keep domain/business logic independent of React and HTTP.
- Use PostgreSQL as the authoritative data store.
- Use Prisma migrations committed to source control.
- Use a separate worker process/container for scheduled jobs.
- Do not run long-running notification work inside a web request.
- Hide provider-specific email, push and hosting code behind adapters.
- Avoid Azure-only dependencies so the application can later run on a DigitalOcean VM.
- Store secrets in environment variables/secret manager, never in source control.
- Use UTC for persisted timestamps where appropriate; apply `Asia/Hong_Kong` when evaluating business calendar rules and displaying local times. Store session local date/time and timezone semantics unambiguously.

Authentication library selection must be checked against current maintenance, Next.js compatibility and secure password/session practices before implementation. Do not invent an authentication implementation from scratch.

---

## 5. Proposed repository structure

Use this as the target structure. Adapt only when there is a clear reason and document the difference.

```text
shine-tutoring/
├── apps/
│   └── web/
│       ├── app/
│       │   ├── (auth)/
│       │   │   └── login/
│       │   ├── (admin)/
│       │   │   ├── dashboard/
│       │   │   ├── academic-years/
│       │   │   ├── sessions/
│       │   │   ├── tutors/
│       │   │   ├── students/
│       │   │   ├── pairings/
│       │   │   ├── attendance/
│       │   │   ├── change-requests/
│       │   │   └── reports/
│       │   ├── (tutor)/
│       │   │   ├── dashboard/
│       │   │   ├── availability/
│       │   │   ├── sessions/
│       │   │   └── change-requests/
│       │   ├── (student)/
│       │   │   └── dashboard/
│       │   ├── api/
│       │   │   └── ...
│       │   ├── layout.tsx
│       │   └── page.tsx
│       ├── components/
│       │   ├── ui/
│       │   ├── forms/
│       │   ├── navigation/
│       │   ├── data-table/
│       │   └── feedback/
│       ├── styles/
│       └── middleware.ts
│
├── worker/
│   ├── src/
│   │   ├── index.ts
│   │   ├── jobs/
│   │   ├── handlers/
│   │   └── scheduler/
│   └── Dockerfile
│
├── src/
│   ├── modules/
│   │   ├── identity/
│   │   ├── users/
│   │   ├── academic-years/
│   │   ├── sessions/
│   │   ├── tutors/
│   │   ├── students/
│   │   ├── availability/
│   │   ├── pairings/
│   │   ├── attendance/
│   │   ├── session-notes/
│   │   ├── change-requests/
│   │   ├── notifications/
│   │   ├── dashboard/
│   │   └── audit/
│   ├── shared/
│   │   ├── auth/
│   │   ├── authorization/
│   │   ├── database/
│   │   ├── validation/
│   │   ├── errors/
│   │   ├── time/
│   │   ├── logging/
│   │   └── result/
│   └── config/
│
├── prisma/
│   ├── schema.prisma
│   ├── migrations/
│   └── seed.ts
│
├── tests/
│   ├── unit/
│   ├── integration/
│   ├── e2e/
│   ├── fixtures/
│   └── factories/
│
├── docs/
│   ├── implementation-plan.md
│   ├── architecture.md
│   ├── data-model.md
│   ├── business-rules.md
│   ├── operations-runbook.md
│   └── decisions/
│
├── scripts/
├── .github/
│   └── workflows/
├── .env.example
├── .gitignore
├── docker-compose.yml
├── Dockerfile
├── package.json
├── pnpm-workspace.yaml
├── tsconfig.json
└── README.md
```

### 5.1 Module boundaries

Each domain module should have clear responsibilities. A module may contain:

```text
module-name/
├── domain/
│   ├── entities.ts
│   ├── rules.ts
│   └── errors.ts
├── application/
│   ├── commands/
│   ├── queries/
│   └── services.ts
├── infrastructure/
│   └── repository.ts
├── validation/
│   └── schemas.ts
└── index.ts
```

Do not create empty folders just to match the diagram. Introduce structure as the module is implemented.

### 5.2 Dependency direction

Preferred dependency direction:

```text
UI / Route Handlers
        |
        v
Application services / use cases
        |
        v
Domain rules and entities
        ^
        |
Repositories / infrastructure adapters
        |
        v
PostgreSQL, email provider, Web Push, job queue
```

Domain rules must not import Next.js components, route handlers or provider SDKs.

---

## 6. Proposed domain model and database entities

This is a conceptual model, not a final Prisma schema. The agent must produce and review an ERD/data-model document before implementing all migrations.

### 6.1 Identity and access

**User**

- id
- email (unique, normalized)
- passwordHash
- name or displayName
- accountStatus (active/deactivated)
- createdAt
- updatedAt

**Role**

- id
- code (ADMIN, TUTOR, STUDENT)

**UserRole**

- userId
- roleId
- unique(userId, roleId)

Use explicit role relations; do not assume one role per user.

**TutorProfile**

- id
- userId (unique)
- contactNumber
- LIFE Group and life-stage fields if retained in the product
- createdAt
- updatedAt

**StudentProfile**

- id
- userId (unique when a student login exists; allow a profile without login if the business workflow requires it)
- name/profile fields
- grade
- school
- phone
- English proficiency
- guardian name/contact
- createdAt
- updatedAt

Do not assume every student must have a login unless this is explicitly decided during detailed design. The system supports student accounts, but account creation and profile linkage should be modelled deliberately.

### 6.2 Academic year and membership

**AcademicYear**

- id
- name (unique)
- startDate
- endDate
- timezone (default `Asia/Hong_Kong`)
- status (draft/active/archived, final lifecycle to be designed)
- createdAt
- updatedAt

**AcademicYearSettings**

- academicYearId
- sessionDefaultCapacity (initial 7)
- tutorMinSessionsPerMonth (initial 2)
- studentMinSessions (initial 2)
- attendanceRequiredPercentage (initial 80)
- other validated settings

**AcademicTerm**

- id
- academicYearId
- name
- startDate
- endDate

The term entity is needed because attendance compliance is measured per term. Do not assume an academic year always has exactly one term. Admin term configuration and any defaults need to be specified before attendance implementation.

**AcademicYearMembership**

- id
- academicYearId
- userId
- membershipType / participation type
- status
- joinedAt
- unique(academicYearId, userId, membershipType) or another constraint appropriate to the chosen membership model

**StudentEnrolment**

- id
- academicYearId
- studentProfileId
- status (TRIAL, ACTIVE, DISCONTINUED)
- enrolledAt
- relevant deposit/status fields if these are year-specific
- unique(academicYearId, studentProfileId)

**TutorYearMembership**

- id
- academicYearId
- tutorProfileId
- status
- unique(academicYearId, tutorProfileId)

The membership design must support one person being both admin and tutor, and a person participating in multiple years.

### 6.3 Sessions and availability

**Session**

- id
- academicYearId
- date
- startTime
- endTime
- timezone
- capacity
- status (planned/open/cancelled/completed, refine during design)
- createdAt
- updatedAt

Persist a real date and start/end time. Do not model sessions only as a weekday recurrence.

**TutorAvailabilitySubmission**

- id
- academicYearId
- tutorProfileId
- month (year + month)
- status (draft/submitted)
- submittedAt
- version or submission history reference

**TutorAvailability**

- id
- submissionId
- sessionId
- availability status
- unique(submissionId, sessionId)

A submitted availability change must not silently overwrite the original submission. It should create a change request linked to the relevant session and preserve history.

### 6.4 Pairing

**SessionAssignment** or **Pairing**

- id
- sessionId
- tutorProfileId
- studentEnrolmentId
- status
- createdBy
- createdAt
- unique constraint to prevent duplicate active assignment of the same student to the same session

The model must allow multiple students per tutor and multiple tutors in a session. Capacity must count distinct active students, not the number of pairing rows.

Pairing saves must run in a transaction and re-check capacity at commit time to prevent concurrent admins exceeding capacity.

### 6.5 Attendance and session notes

**Attendance**

- id
- sessionId
- studentEnrolmentId
- status (present/absent/other only if later approved)
- source (TUTOR/ADMIN)
- markedByUserId
- markedAt
- isAdminOverride or equivalent explicit precedence model
- unique(sessionId, studentEnrolmentId)

Prefer one authoritative attendance row with a clear admin override and audit history, or a versioned event model. Do not let a tutor update an admin-authoritative record.

**SessionNote**

- id
- sessionId
- tutorProfileId
- content
- submittedAt
- updatedAt

Define whether a note is per tutor/session or per student/tutor/session during detailed design. The UI requirement includes student-related previous logs, so the data model must support retrieving notes relevant to a student without leaking another student's information.

**AttendanceAuditEvent**

- id
- attendanceId
- previousValue
- newValue
- actorUserId
- reason
- createdAt

An audit trail is Phase 1 as a user-facing feature, but the MVP should still record enough metadata to support reliable precedence and debugging.

### 6.6 Cancellation and rescheduling

**SessionChangeRequest**

- id
- sessionId
- requestedByUserId
- type (CANCELLATION / RESCHEDULE)
- reason
- proposedDate
- proposedStartTime
- proposedEndTime
- suggestedReplacementTutorId (nullable)
- leadAgreementConfirmed (required true for cancellation)
- noticeMinutes (calculated)
- commitmentWarningTriggered
- status (PENDING / APPROVED / REJECTED / WITHDRAWN)
- reviewedByUserId
- reviewedAt
- adminNote
- createdAt
- updatedAt

Store a snapshot of the original session details or rely on immutable session-change history so that the original values remain inspectable after an approved change.

**SessionChangeRiskFlag**

- id
- changeRequestId
- ruleCode
- severity
- details
- status (OPEN / REVIEWED / RESOLVED)
- reviewedByUserId
- reviewedAt

Risk thresholds for short notice and repeated changes are not yet specified. Make them configurable or clearly documented as pending; do not invent production thresholds.

### 6.7 Notifications and audit

**Notification**

- id
- recipientUserId
- type
- channel
- title
- body
- relatedEntityType
- relatedEntityId
- scheduledAt
- sentAt
- status
- failureDetails
- idempotencyKey (unique)

**PushSubscription**

- id
- userId
- endpoint
- keys
- createdAt
- lastUsedAt
- revokedAt

**AuditLog**

- id
- actorUserId
- action
- entityType
- entityId
- beforeData (carefully scoped)
- afterData (carefully scoped)
- createdAt

Do not store passwords, tokens or unnecessary sensitive personal information in audit payloads or logs.

---

## 7. Application architecture and request flow

### 7.1 Route handlers

Route handlers should be thin:

1. Authenticate the user.
2. Validate request input using a schema.
3. Call an application service.
4. Map known domain errors to appropriate HTTP responses.
5. Return a typed response.

Do not place complex pairing, attendance, commitment or approval rules directly in route handlers.

### 7.2 Application services

Example use cases:

- `CreateAcademicYear`
- `CreateSession`
- `SubmitTutorAvailability`
- `RequestAvailabilityChange`
- `CreateStudentEnrolment`
- `AssignStudentToTutor`
- `SaveSessionPairings`
- `SubmitSessionNote`
- `MarkAttendance`
- `OverrideAttendanceAsAdmin`
- `RequestSessionCancellation`
- `RequestSessionReschedule`
- `ApproveSessionChangeRequest`
- `RejectSessionChangeRequest`
- `CalculateTermAttendanceCompliance`
- `GenerateScheduledNotifications`

Services should enforce authorization and business rules, and use repositories for persistence.

### 7.3 Authorization

Implement central authorization helpers/policies, for example:

- `requireAuthenticatedUser()`
- `requireRole("ADMIN")`
- `canAccessAcademicYear(user, academicYearId)`
- `canViewSession(user, sessionId)`
- `canEditAttendance(user, attendanceId)`
- `canSubmitSessionNote(user, sessionId)`

Every service or route that reads/writes protected data must enforce the correct policy. Scope tutor/student queries by their membership and assignment relationships.

### 7.4 Data isolation

- Do not trust academic-year IDs supplied by the browser.
- Resolve access from the authenticated user and database relationships.
- Tutors must not access another tutor's private records unless an explicit admin permission applies.
- Students must not access another student's profile, attendance or notes.
- Admins can access all academic years.
- Historical tutor/student views must reject write operations.

---

## 8. MVP implementation sequence

Build in milestones. Do not begin all modules at once.

### Milestone 0 — Repository and engineering foundation

**Deliverables**

- Next.js + TypeScript application skeleton.
- Package manager and scripts.
- Strict TypeScript configuration.
- ESLint/formatting.
- Environment validation.
- Docker Compose for local PostgreSQL and application.
- Prisma connection and first migration.
- Vitest and Playwright setup.
- CI workflow.
- Structured logging and error handling.
- README with local setup instructions.

**Acceptance criteria**

- A new developer can clone the repository, configure `.env`, start dependencies and run the app.
- Database migration can be applied from a clean database.
- Unit tests, typecheck and lint run in CI.
- A basic Playwright smoke test passes.
- Secrets are not committed.

### Milestone 1 — Identity, roles and authorization

**Deliverables**

- Admin-created user accounts.
- Secure email/password login/logout.
- Password hashing.
- Multiple roles per account.
- Admin, tutor and student route protection.
- Academic-year membership access checks (membership data can be introduced in the next milestone, but policy interfaces should exist).
- No public registration route.

**Acceptance criteria**

- Admin can create an account.
- Unauthenticated users cannot access protected pages or APIs.
- A user with Admin and Tutor roles can access both role workflows.
- Tutor/student cannot access admin-only endpoints by calling APIs directly.
- No public self-registration is available.
- Password hashes, not plaintext passwords, are stored.

### Milestone 2 — Academic years, terms and session calendar

**Deliverables**

- Create/edit/archive academic years according to approved lifecycle rules.
- Configure academic terms.
- Configure academic-year settings.
- Create/edit sessions with actual dates, start/end times, capacity and status.
- Session list and detail screens.
- Timezone-safe date/time handling.
- Membership linking for tutors and students.
- Historical-year access and read-only enforcement.

**Acceptance criteria**

- Admin can create an academic year and term.
- Admin can create sessions on arbitrary dates and weekdays.
- A date can have multiple sessions.
- Each session can have its own time and capacity.
- Default capacity is 7 but can be changed.
- No weekday recurrence is assumed.
- Tutors/students see only years in which they participated.
- Tutor/student writes to historical years are rejected server-side.

### Milestone 3 — Tutor and student management

**Deliverables**

- Tutor profiles and academic-year tutor membership.
- Student profiles and academic-year enrolment.
- English proficiency options.
- Student status lifecycle.
- Configurable `student_min_sessions`.
- Configurable `tutor_min_sessions`.
- Admin list/detail/create/edit screens.

**Acceptance criteria**

- Admin can create and maintain tutor and student profiles.
- New student enrolment starts Trial.
- Student status is year-specific.
- Core profiles persist across years.
- Configurable values are read from the academic-year settings.
- Student cannot be enrolled twice in the same academic year.

### Milestone 4 — Tutor availability and commitment tracking

**Deliverables**

- Tutor view of upcoming configured sessions.
- Monthly availability submission flow.
- Confirmation and submitted state.
- Admin availability overview.
- Monthly commitment calculation.
- Availability history.
- Server-side prevention of direct edits after submission.
- Change submission routed into the session-change request workflow.

**Acceptance criteria**

- Tutor can select and submit availability for individual configured sessions.
- Availability is not based on fixed weekdays.
- Admin can identify outstanding submissions.
- Admin can identify tutors below minimum monthly commitment.
- A submitted availability change cannot silently update availability.
- Commitment value is configurable, with initial value 2 sessions/month.

### Milestone 5 — Manual pairing

**Deliverables**

- Admin session pairing screen.
- List eligible students and available tutors.
- Assign/unassign student-tutor pairings.
- 1:1 ratio indicator.
- Capacity validation.
- Student/tutor context panels with permitted history.
- Save/confirm workflow.

**Acceptance criteria**

- Admin can pair students and tutors for a session.
- A tutor can have multiple students.
- Pairing does not enforce 1:1 as a hard limit.
- Capacity cannot be exceeded, including under concurrent saves.
- Capacity counts distinct students across all proficiency groups.
- No hardcoded group leads or fixed group mappings exist.
- Non-admin users cannot change pairings.

### Milestone 6 — Session views, attendance and notes

**Deliverables**

- Tutor upcoming-session list and next-session shortcut.
- Session detail page.
- Tutor session note form.
- Student attendance control.
- Admin attendance override.
- Student-related previous notes view.
- Past-session note submission.
- Trial-to-Active automation.
- Term attendance calculation and dashboard values.

**Acceptance criteria**

- Assigned tutor can view relevant session and student information.
- Tutor can submit notes for an eligible session.
- Tutor can mark attendance.
- Admin can mark absent and override tutor attendance.
- Tutor cannot overwrite an admin override.
- Student becomes Active after configured confirmed attendance count.
- Attendance requirement is calculated per term using ceiling rounding.
- Cancelled sessions are excluded from denominator.
- Late-added sessions are excluded from both compliance numerator and denominator, but operational attendance is retained.
- UI shows percentage and attended/required count.
- Students cannot join partway through a term.

### Milestone 7 — Cancellation and rescheduling workflow

**Deliverables**

- Tutor request screens.
- Mandatory lead-agreement checkbox for cancellation.
- Minimum-commitment warning.
- Admin review queue.
- Approve/reject actions.
- Session update only after approval.
- Notice-period calculation.
- Risk flag framework.
- Request and decision history.
- Notifications on submission and decision.

**Acceptance criteria**

- Every cancellation requires the checkbox.
- Cancellation cannot be submitted without the checkbox.
- If cancellation puts tutor below minimum, warning appears.
- Warning does not block submission.
- Admin approval is required before schedule changes.
- Rejected requests leave the official schedule unchanged.
- Original session details remain auditable.
- Rescheduling requires proposed date/time and reason.
- Submitted availability changes use this same approval workflow.
- Student-initiated slot swaps do not exist.

**Pending detailed design:** exact short-notice and repeat-request thresholds. Implement configurable rules or leave the relevant rule disabled until approved; do not invent a threshold.

### Milestone 8 — Notifications and background worker

**Deliverables**

- Separate worker runtime.
- PostgreSQL-backed job queue.
- Notification abstraction and delivery adapters.
- In-app notification storage/read state.
- Email delivery.
- Web Push subscription management and delivery.
- Scheduled reminder jobs.
- Retry and failure handling.
- Idempotency and notification logs.

**Acceptance criteria**

- Worker can run separately from the web application.
- Job retries do not create duplicate notifications.
- All calendar calculations use `Asia/Hong_Kong`.
- Upcoming reminder is sent on preceding Sunday; for Sunday sessions, one week earlier.
- Second upcoming reminder is sent 24 hours before session.
- Availability reminder runs 14 days before next month.
- Availability follow-up runs 7 days before next month only when tutor is below minimum.
- Missing notes reminder runs at 10 PM on session date.
- Second missing-notes reminder runs 18 hours after session only if still missing.
- Month-end reminder targets only outstanding notes.
- Relevant users are notified of schedule-change submission and decision.
- Student upcoming-session reminders are not sent.

### Milestone 9 — Admin dashboard and operational readiness

**Deliverables**

- Admin overview dashboard.
- Upcoming sessions.
- Tutor availability/commitment summary.
- Missing notes overview.
- Student attendance monitoring.
- Operational alerts.
- Audit events for sensitive operations.
- Production deployment and backup documentation.

**Acceptance criteria**

- Admin can identify upcoming operational work from one dashboard.
- Attendance displays percentage and attended/required values.
- Missing notes can be filtered by session/tutor/date.
- Dashboard queries are scoped to authorized academic years.
- Backup and restore procedures are documented and tested.
- Production configuration does not rely on development secrets or debug mode.

---

## 9. Phase 1 implementation plan

Do not start Phase 1 until MVP acceptance criteria are met and production operation is stable.

### Phase 1A — Academic-year rollover

- Copy relevant settings from a previous academic year.
- Copy session templates/configuration only where appropriate; actual dates must be reviewed and confirmed.
- Holiday management.
- Session cancellation management.
- Preserve original year records and IDs.
- Require admin review before publishing a new year's schedule.

### Phase 1B — Pairing improvements

- Automated tutor/student pairing suggestions.
- Use availability, capacity and relevant configured constraints.
- Keep admin in control of final confirmation.
- Provide explainable reasons for suggested allocations.
- Do not hardcode group leads or language coverage mappings.
- Any language requirements must be configurable.

### Phase 1C — Session history improvements

- Past session list.
- Session status tracking.
- Search and filtering.
- Session change history UI.
- Replacement tutor selection/suggestions for change requests.

### Phase 1D — Homework requests

- Student submits a homework request for a specific session.
- Subject selection: English, Mathematics, Physics, Chemistry, Biology.
- Topic/question description.
- Assigned tutor can view requests before session.
- Admin overview.
- Homework request notifications.

### Phase 1E — Audit, risk and reports

- Full attendance and notes audit trail UI.
- Attendance risk warnings.
- Attendance reports.
- Session reports.
- CSV and Excel exports.

---

## 10. Phase 2 implementation plan

Only begin after Phase 1 is stable.

1. Homework photo/document attachments.
2. Homework request status tracking.
3. Academic-year summary dashboard/reporting.

---

## 11. Background job design

The worker is a separate process using the same application/domain modules and database.

### 11.1 Job categories

- Session reminder scheduling.
- Tutor availability reminder scheduling.
- Missing session note checks.
- Month-end missing-note summary.
- Schedule-change notifications.
- Admin operational alerts.
- Phase 1 homework notifications.

### 11.2 Scheduling approach

Prefer jobs generated from database state and scheduled with explicit timestamps. For example:

- When a session is created or changed, calculate its reminder timestamps.
- When a session is cancelled, cancel or invalidate its pending reminders.
- When a note is submitted, pending missing-note jobs should become no-ops.
- At execution time, re-check current state before sending.
- For recurring calendar checks (monthly reminders), calculate the next run using `Asia/Hong_Kong`.

Do not rely only on a job payload's old snapshot. Always verify the current database state before sending.

### 11.3 Idempotency

Each notification should have a deterministic idempotency key based on:

- Notification type
- Recipient
- Related session or month
- Reminder stage

Enforce uniqueness in the database. Retries should reuse the same idempotency key.

### 11.4 Sunday reminder interpretation

For a session on Sunday, the preceding-Sunday reminder is the Sunday exactly one week before. For other session weekdays, use the preceding Sunday before the session date. Confirm the precise hour-of-day for the reminder during notification UX design; do not infer a delivery hour from this plan.

### 11.5 Month-end reminder

At month-end, identify sessions in the relevant month with missing notes. Avoid duplicate month-end notifications on worker retries. Define the local month boundary in `Asia/Hong_Kong`.

---

## 12. Security, privacy and reliability requirements

### 12.1 Security

- Hash passwords with a maintained password-hashing library.
- Use secure, HTTP-only, SameSite cookies for browser sessions.
- Protect state-changing requests against CSRF as appropriate to the authentication approach.
- Validate all inputs server-side.
- Apply rate limits to login and sensitive endpoints.
- Use least-privilege database credentials.
- Enforce role and record-level authorization server-side.
- Do not expose secrets or stack traces to clients.
- Secure Web Push subscription endpoints and allow users/admins to revoke subscriptions.
- Avoid logging passwords, session tokens, push keys or unnecessary personal data.

### 12.2 Privacy

Student information, guardian contact information, attendance and tutor notes are sensitive operational data.

- Only expose the minimum data required for each role.
- Ensure a tutor sees only assigned/authorized student records.
- Ensure a student sees only their own permitted records.
- Restrict admin functions to authorized users.
- Document data retention, backup and deletion policies before production launch.

### 12.3 Reliability

- Use database transactions for pairing saves, approvals and other multi-step changes.
- Add appropriate foreign keys, uniqueness constraints and indexes.
- Use safe retries for background jobs.
- Record failed notification attempts.
- Provide database backups and test restoration.
- Handle timezone and daylight-saving conversions explicitly even though the configured business timezone is `Asia/Hong_Kong`.
- Use pagination for growing lists.
- Avoid N+1 database query patterns.

---

## 13. Testing strategy and required test cases

TDD is mandatory for every milestone.

### 13.1 Unit tests

Test pure domain rules, including:

- Role and access policy decisions.
- Tutor monthly commitment calculation.
- Student Trial-to-Active threshold.
- Attendance percentage and ceiling rounding.
- Exclusion of cancelled sessions.
- Exclusion of late-added sessions from both compliance numerator and denominator.
- Cancellation minimum-commitment warning calculation.
- Mandatory cancellation confirmation validation.
- Notice-period calculation.
- Risk-rule evaluation.
- Reminder date calculation in `Asia/Hong_Kong`.

### 13.2 Integration tests

Use a real PostgreSQL test database for:

- Account creation and role assignment.
- Academic-year membership and historical access.
- Session creation and capacity.
- Availability submission and change request creation.
- Pairing save and concurrent capacity protection.
- Attendance and admin override precedence.
- Trial-to-Active transition.
- Cancellation approval and rejection.
- Session schedule changes only after approval.
- Notification idempotency and job state.

### 13.3 End-to-end tests

At minimum, automate these journeys:

1. Admin logs in and creates an academic year, term and sessions on irregular weekdays.
2. Admin creates tutor and student accounts/profiles and links them to the year.
3. Tutor logs in and submits availability for individual sessions.
4. Admin views availability and pairs students with available tutors.
5. Tutor opens an assigned session, submits notes and marks attendance.
6. Admin marks a student absent and the tutor cannot overwrite the admin record.
7. Student reaches the configured attendance threshold and moves from Trial to Active.
8. Tutor submits a cancellation with the required checkbox.
9. Cancellation below monthly minimum displays a warning but remains submittable.
10. Admin rejects a cancellation and the session remains unchanged.
11. Admin approves a cancellation and the official session state changes.
12. Tutor/student cannot modify historical-year records.
13. Notification worker sends eligible reminders and does not send reminders when the conditions are no longer true.

### 13.4 Quality gates

Before merging each milestone:

- Unit tests pass.
- Integration tests pass.
- Relevant Playwright tests pass.
- `tsc --noEmit` or equivalent typecheck passes.
- Lint passes.
- Formatting check passes.
- Prisma schema validation and migration checks pass.
- No secrets are committed.
- No known authorization bypass is left unresolved.

---

## 14. Environment, local development and deployment

### 14.1 Environment variables

Create `.env.example` with placeholders only. Expected categories:

```dotenv
NODE_ENV=development
APP_URL=http://localhost:3000
APP_TIMEZONE=Asia/Hong_Kong

DATABASE_URL=postgresql://...
AUTH_SECRET=replace-with-a-long-random-secret

EMAIL_PROVIDER=...
EMAIL_FROM=...
EMAIL_API_KEY=...

WEB_PUSH_PUBLIC_KEY=...
WEB_PUSH_PRIVATE_KEY=...
WEB_PUSH_SUBJECT=mailto:admin@example.com

JOB_QUEUE_DATABASE_URL=postgresql://...

LOG_LEVEL=debug
```

The exact variable names depend on selected libraries. Never commit real values.

### 14.2 Local services

Docker Compose should provide:

- PostgreSQL
- Web application
- Background worker

For local development, the web and worker may share a built image but must run as separate processes/commands.

### 14.3 Deployment portability

The application should run in containers without depending on Azure-only APIs.

Potential deployment options to evaluate:

**Option A: Azure**

- Container hosting for web and worker.
- PostgreSQL hosting.
- Managed secrets and backups where cost-effective.

**Option B: Linux VM**

- One Linux VM.
- Docker Compose.
- PostgreSQL container or managed PostgreSQL.
- Reverse proxy with TLS.
- Scheduled backups to separate storage.

The available budget is approximately **HKD 400/month**, but it is a ceiling, not a spending target. Before choosing infrastructure, prepare a current, itemised monthly estimate for compute, database, storage, backups, bandwidth, email and any paid notification services. Prefer the lowest-cost option that meets stability, backup and responsiveness requirements. Do not assume managed services fit the budget without checking current prices.

### 14.4 Operations documentation

Document:

- Initial deployment.
- Environment configuration.
- Database migration procedure.
- Backup schedule.
- Restore procedure.
- Worker monitoring.
- Log access.
- Secret rotation.
- Application update and rollback.
- Incident response contacts/process.

---

## 15. UI implementation guidance

Build a responsive, accessible interface. Prioritise clear operational workflows over decorative complexity.

### Admin navigation

Suggested sections:

- Dashboard
- Academic Years
- Sessions
- Tutors
- Students
- Availability
- Pairings
- Attendance & Notes
- Change Requests
- Reports (Phase 1)

### Tutor navigation

Suggested sections:

- Dashboard
- Availability
- Upcoming Sessions
- Past Sessions
- Change Requests

### Student navigation

Suggested sections:

- Dashboard
- My Academic Years
- My Sessions/Records (only if the final student experience requires them)

### UI requirements

- Show clear loading, empty, success and error states.
- Confirm destructive or irreversible actions.
- Display the reason when an action is blocked.
- Display the minimum-commitment warning before cancellation submission.
- Make the cancellation lead-agreement checkbox prominent and mandatory.
- Clearly distinguish pending requests from approved schedule changes.
- Display dates/times in `Asia/Hong_Kong`.
- Ensure forms are keyboard accessible and labels are associated with controls.
- Use pagination or filtering for large lists.

---

## 16. Decisions still requiring detailed design

These are not permission to invent behaviour. The agent should record them as open decisions and ask the product owner or propose options for approval before finalising the affected implementation.

1. **Academic term setup:** How many terms exist in an academic year, and who configures their dates? Attendance is term-based, so this must be resolved before the attendance compliance feature is finalised.
2. **Risk thresholds:** What notice period counts as short notice? How many recent reschedules trigger a repeated-change flag? Which time window applies?
3. **Reminder delivery hour:** What local time should the preceding-Sunday and 24-hour session reminders be sent?
4. **Student login:** Does every student need a login, or can an admin maintain a student profile without student credentials? The system supports student accounts, but the exact account-creation policy needs confirmation.
5. **Student-facing functionality:** Which student records and session details should students see, beyond access to their own academic-year information?
6. **Session-note shape:** Are notes per tutor/session, per student/session, or per tutor/student/session?
7. **Cancellation optional fields:** Confirm the exact fields displayed on the cancellation form beyond the reason and mandatory lead-agreement checkbox.
8. **Monthly commitment calculation:** Confirm whether the minimum is based on available sessions, assigned sessions, approved sessions, or sessions actually conducted. The admin dashboard and warning must use one consistent definition.
9. **Availability submission deadline:** Confirm whether there is a deadline and what happens when a tutor submits late.
10. **Session time model:** Confirm whether sessions crossing midnight are allowed (likely not, but do not assume).
11. **Student attendance denominator:** Confirm how term eligibility is affected by sessions cancelled after they were originally scheduled. Current rule excludes cancelled sessions.
12. **Notification recipients:** Confirm exact recipients for each change-request event and admin alert.
13. **Account deactivation and password reset:** These are Phase 1. Confirm whether an admin can deactivate an account while historical academic-year records remain accessible to admins.

Until decisions are made:

- Do not build hardcoded assumptions into the database.
- Use explicit configuration where appropriate.
- Keep unresolved behaviours isolated behind domain policies.
- Document assumptions in `docs/decisions/` and seek approval.

---

## 17. Recommended first tasks for the AI agent

The first agent session should not attempt to build the entire application.

### Task 1 — Repository assessment

- Inspect the current repository.
- Report framework, package manager, dependencies, current structure, tests and deployment files.
- Identify missing foundation components.
- Do not make broad code changes yet.

### Task 2 — Architecture and data model proposal

Create:

- `docs/architecture.md`
- `docs/data-model.md`
- `docs/business-rules.md`
- `docs/decisions/` entries for material technical choices

Include an ERD or Mermaid diagram. Clearly mark unresolved product decisions.

### Task 3 — Foundation implementation

Implement Milestone 0 only:

- App skeleton
- PostgreSQL
- Prisma
- Docker Compose
- Environment validation
- Vitest
- Playwright
- CI
- README

Use TDD where applicable and demonstrate a clean setup from scratch.

### Task 4 — Identity milestone

Implement Milestone 1 after foundation acceptance.

### Task 5 — Continue milestone by milestone

Do not skip ahead. Do not combine several complex milestones into one unreviewed implementation.

---

## 18. Definition of MVP complete

The MVP is ready for acceptance when:

- Admin can create accounts, academic years, terms, sessions, tutors and students.
- Sessions can be configured on arbitrary dates with configurable times and capacities.
- Users have correct role and academic-year access restrictions.
- Tutors can submit availability and admins can review it.
- Admins can manually pair tutors and students.
- Capacity and pairing rules are enforced.
- Tutors can submit session notes and attendance.
- Admin attendance overrides tutor attendance.
- Trial students automatically become Active at the configured attendance threshold.
- Attendance compliance is calculated correctly per term, including cancelled and late-added session exclusions.
- Tutors can submit cancellation/rescheduling requests.
- Every cancellation requires the lead-agreement checkbox.
- Minimum-commitment cancellation warnings are shown but do not block submission.
- Admin approval is required before official schedule changes.
- Required MVP notifications are delivered through configured channels with idempotent retries.
- Admin dashboard shows the required operational information.
- Authorization, auditability, backups and deployment procedures are in place.
- Automated tests, typecheck and lint pass.

A feature is not complete merely because its screen exists. Its business rules, server-side authorization, persistence, error handling and automated tests must also be complete.

---

## 19. Final instruction to the implementation agent

Treat this document and the confirmed business rules as the product requirements baseline.

Implement the MVP in the milestone order. Use TDD. Keep the architecture modular and portable. Preserve academic-year history. Enforce permissions on the server. Make configurable values genuinely configurable. Keep background jobs separate from web requests. Do not silently make product decisions where this document identifies an open question.

At the end of each milestone, provide:

- Summary of delivered functionality.
- Files and migrations changed.
- Tests added.
- Exact commands run and their actual results.
- Any unresolved decisions or deviations.
- Recommended next milestone.

**Do not start Phase 1 until the MVP has passed its acceptance criteria and the product owner has approved the MVP.**
