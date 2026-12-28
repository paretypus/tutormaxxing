# SHINE Tutoring — Data Model

Status: conceptual model and ERD for review before Module 1/2 migrations.
This is not the final Prisma schema. Unresolved product decisions are marked **[OPEN]**.

## 1. Principles

- An account (`User`) is persistent and reused across academic years.
- Profiles (`TutorProfile`, `StudentProfile`) persist; participation/statuses are year-scoped.
- Operational records belong to an academic year and are preserved forever.
- Prefer one authoritative attendance row with explicit admin-override precedence.
- Uniqueness constraints and foreign keys carry integrity; transactions guard multi-record rules.
- Attendance compliance is measured per term, so `AcademicTerm` exists even before it is configured in UI.

## 2. ERD

```mermaid
erDiagram
    User ||--o{ UserRole : has
    Role ||--o{ UserRole : assigned
    User ||--o| TutorProfile : owns
    User ||--o| StudentProfile : owns
    User ||--o{ AcademicYearMembership : participates
    AcademicYear ||--o{ AcademicYearMembership : contains
    AcademicYear ||--|| AcademicYearSettings : configures
    AcademicYear ||--o{ AcademicTerm : has
    AcademicYear ||--o{ Session : schedules
    AcademicYear ||--o{ StudentEnrolment : enrols
    AcademicYear ||--o{ TutorYearMembership : includes
    StudentProfile ||--o{ StudentEnrolment : enrolled_in
    TutorProfile ||--o{ TutorYearMembership : joins
    TutorProfile ||--o{ TutorAvailabilitySubmission : submits
    TutorAvailabilitySubmission ||--o{ TutorAvailability : lists
    Session ||--o{ TutorAvailability : offered_for
    Session ||--o{ SessionAssignment : has
    TutorProfile ||--o{ SessionAssignment : assigned
    StudentEnrolment ||--o{ SessionAssignment : assigned
    Session ||--o{ Attendance : records
    StudentEnrolment ||--o{ Attendance : records
    Session ||--o{ StudentSessionNote : records
    TutorProfile ||--o{ StudentSessionNote : authors
    StudentEnrolment ||--o{ StudentSessionNote : receives
    Session ||--o{ SessionChangeRequest : requested_for
    User ||--o{ SessionChangeRequest : requests
    SessionChangeRequest ||--o{ SessionChangeRiskFlag : flagged_by
    Session ||--o{ SessionHistory : log
    User ||--o{ Notification : receives
    User ||--o{ PushSubscription : subscribes
    User ||--o{ AuditLog : acts
```

## 3. Identity and access

### User

| Field                | Notes                                              |
| -------------------- | -------------------------------------------------- |
| id                   | UUID PK                                            |
| email                | unique, normalized (lowercase/trimmed)             |
| passwordHash         | never logged or exported                           |
| displayName          |                                                    |
| accountStatus        | `ACTIVE` / `DEACTIVATED` (deactivation is Phase 1) |
| createdAt, updatedAt |                                                    |

### Role / UserRole

- `Role.code`: `ADMIN`, `TUTOR`, `STUDENT` (seeded).
- `UserRole`: unique `(userId, roleId)`. Supports multiple roles per account.

### TutorProfile

| Field                | Notes                                                                              |
| -------------------- | ---------------------------------------------------------------------------------- |
| id                   | UUID PK                                                                            |
| userId               | unique FK to User                                                                  |
| contactNumber        |                                                                                    |
| lifeGroup, lifeStage | **[OPEN]** retained only if product owner confirms (`ui_ux` §12, open decision 11) |
| createdAt, updatedAt |                                                                                    |

### StudentProfile

| Field                         | Notes                                                                             |
| ----------------------------- | --------------------------------------------------------------------------------- |
| id                            | UUID PK                                                                           |
| userId                        | nullable unique FK to User — student login policy is **[OPEN]** (open decision 4) |
| name                          |                                                                                   |
| grade                         |                                                                                   |
| school                        |                                                                                   |
| phone                         |                                                                                   |
| englishLevel                  | `BASIC` / `FUNCTIONAL_ENGLISH` / `EMI`                                            |
| guardianName, guardianContact | detailed structure/validation **[OPEN]** (open decision 10)                       |
| depositStatus                 | detailed structure **[OPEN]** (open decision 10)                                  |
| createdAt, updatedAt          |                                                                                   |

## 4. Academic year and membership

### AcademicYear

- `id`, `name` (unique), `startDate`, `endDate`, `timezone` (default `Asia/Hong_Kong`), `status` (`DRAFT`/`ACTIVE`/`ARCHIVED`, lifecycle to be finalized), timestamps.
- Number of terms and term configuration by admin is an entity; defaults/UI **[OPEN]** (open decision 1).

### AcademicYearSettings

- `academicYearId` PK/FK
- `sessionDefaultCapacity` (default 7)
- `tutorMinSessionsPerMonth` (default 2)
- `studentMinSessions` (default 2)
- `attendanceRequiredPercentage` (default 80)
- `riskShortNoticeHours`, `riskRepeatCount`, `riskLookbackDays` — **[OPEN]** thresholds; store config with rule disabled until approved (open decision 2)
- Additional validated settings added as needed.

### AcademicTerm

- `id`, `academicYearId`, `name`, `startDate`, `endDate`.
- Do not assume exactly one term per year.

### AcademicYearMembership

- `id`, `academicYearId`, `userId`, `membershipType` (`TUTOR`/`STUDENT`), `status` (`ACTIVE`/`INACTIVE`), `joinedAt`, timestamps.
- Supports admin+tutor overlap and multi-year participation.
- Unique `(academicYearId, userId, membershipType)`.
- **Retired in Milestone 3** (ADR 0006): migrated to `TutorProfile`/`TutorYearMembership` and `StudentProfile`/`StudentEnrolment`. Admins retain global access without rows.
- **Implemented tables (Milestone 3):** `TutorProfile` (`id`, `userId` unique, `contactNumber`), `StudentProfile` (`id`, nullable unique `userId`, `name`, `grade`, `school`, `phone?`, `englishLevel`, `guardianName?`, `guardianContact?`, `depositStatus?`), `TutorYearMembership` (`academicYearId`, `tutorProfileId`, `status ACTIVE|INACTIVE`, unique pair), `StudentEnrolment` (`academicYearId`, `studentProfileId`, `status TRIAL|ACTIVE|DISCONTINUED`, unique pair). See ADR 0006 for access and validation rules.

### StudentEnrolment

- `id`, `academicYearId`, `studentProfileId`, `status` (`TRIAL`/`ACTIVE`/`DISCONTINUED`), `enrolledAt`, optional year-specific deposit fields.
- Unique `(academicYearId, studentProfileId)` — no duplicate enrolment in the same year; no mid-term joins.

### TutorYearMembership

- `id`, `academicYearId`, `tutorProfileId`, `status`.
- Unique `(academicYearId, tutorProfileId)`.

## 5. Sessions and availability

### Session

- `id`, `academicYearId`, `date` (`@db.Date`), `startTime`/`endTime` (`HH:mm` strings), `timezone`, `capacity`, `status` (`PLANNED`/`OPEN`/`COMPLETED`/`CANCELLED`), `termId` (nullable, assigned for compliance), timestamps.
- Multiple sessions per date allowed; times are real configured values, never weekday recurrence.
- Must fall within the academic year dates; optional linked term must belong to the year and contain the session date (ADR 0005).
- Crossing-midnight sessions are **[OPEN]** (provisional: same-day only, see ADR 0005).

### TutorAvailabilitySubmission

- **Implemented in Milestone 4** (`tutor_availability_submissions`): `id`, `academicYearId`, `tutorProfileId`, `month` (`YYYY-MM` in `Asia/Hong_Kong`), `status` (`DRAFT`/`SUBMITTED`), `submittedAt`, timestamps; unique `(academicYearId, tutorProfileId, month)`.
- Availability submission deadline/late behaviour is **[OPEN]** (open decision 9); not assumed.

### TutorAvailability

- **Implemented in Milestone 4, changed per ADR 0008** (`tutor_availabilities`): `id`, `submissionId`, `date` (`@db.Date`), `available` boolean, `createdAt`; unique `(submissionId, date)`.
- A row means the tutor is available for that calendar date, covering **all** sessions configured that day (e.g. both Thursday sessions).
- Submitted changes never overwrite the original submission; they create a `SessionChangeRequest` (`AVAILABILITY_CHANGE`) targeting a date, see ADR 0008.

## 6. Pairing

### SessionAssignment (pairing)

- **Implemented in Milestone 5** (`session_assignments`, ADR 0009): `id`, `sessionId`, `tutorProfileId`, `studentEnrolmentId`, `status` (`DRAFT`/`CONFIRMED`/`REMOVED`), `createdByUserId`, `createdAt`, `updatedAt`.
- Partial unique index `session_assignments_active_student_session_key` prevents duplicate **active** (`DRAFT`/`CONFIRMED`) assignment of the same student per session; historical `REMOVED` rows are preserved.
- Multiple students per tutor and multiple tutors per session allowed.
- Capacity counts distinct active students across all proficiency groups; pairing mutations lock the session row (`SELECT ... FOR UPDATE`) inside a transaction so concurrent saves cannot exceed capacity.
- `SessionAssignmentHistory` (`session_assignment_history`): `id`, `sessionId`, `studentEnrolmentId`, `tutorProfileId`, `action` (`CONFIRMED`/`ASSIGNED`/`REMOVED`), `actorUserId`, `createdAt` — records every confirmed change and preserves previous assignments.

## 7. Attendance and session notes

### Attendance

- **Implemented in Milestone 6** (`attendance`, ADR 0010): `id`, `sessionId`, `studentEnrolmentId`, `status` (`PRESENT`/`ABSENT`), `source` (`TUTOR`/`ADMIN`), `markedByUserId`, `markedAt`, `isAdminOverride`, `createdAt`, `updatedAt`; unique `(sessionId, studentEnrolmentId)`.
- Admin override takes precedence; tutor log saves do not modify rows with `isAdminOverride = true`.

### AttendanceAuditEvent

- **Implemented in Milestone 6** (`attendance_audit_events`): `id`, `attendanceId`, `previousValue` (nullable), `newValue`, `actorUserId`, `createdAt`.

### StudentSessionNote

- **Implemented in Milestone 6** (`student_session_notes`, ADR 0010): per student per tutor/session; `id`, `sessionId`, `studentEnrolmentId`, `tutorProfileId`, optional `covered`, `progress`, `followUp`, `handover`, `createdAt`, `updatedAt`; unique `(sessionId, studentEnrolmentId, tutorProfileId)`.
- Rows exist only when at least one note field is non-empty (clearing all fields deletes the row); tutor notes are private to tutors/admins, never exposed to students. Admin never edits tutor notes in place.

### AdminSessionNote

- **Implemented in Milestone 6** (`admin_session_notes`): separate session-level admin note — `id`, `sessionId`, `authorUserId`, `content`, `createdAt`, `updatedAt`. Authorship/timestamps preserved.

## 8. Cancellation and rescheduling

### SessionChangeRequest

- **Implemented in Milestone 4 for availability changes; completed in Milestone 7** (`session_change_requests`, ADR 0011): `id`, nullable `sessionId`, nullable `academicYearId`, nullable `availabilityDate` (`@db.Date`), `requestedByUserId`, `type` (`AVAILABILITY_CHANGE`/`RESCHEDULE`/`CANCELLATION`), `status` (`PENDING`/`APPROVED`/`REJECTED`/`WITHDRAWN`), nullable `requestedAvailability`, `reason`, `proposedDate` (`@db.Date`), `proposedStartTime`, `proposedEndTime`, `leadAgreementConfirmed`, `noticeMinutes`, `commitmentWarningTriggered`, `originalSessionSnapshot` (JSON), `reviewedByUserId`, `reviewedAt`, `adminNote`, `createdAt`, `updatedAt`.
- Official session/availability changes occur only after admin approval; rejection leaves official data unchanged. Original session details remain via the snapshot and `SessionHistory`.
- Replacement tutor suggestion is Phase 1; not implemented.

### SessionChangeRiskFlag

- **Implemented in Milestone 7** (`session_change_risk_flags`): `id`, `changeRequestId`, `ruleCode` (`SHORT_NOTICE`/`REPEATED_RESCHEDULING`/`SCHEDULING_CONFLICT`), `severity`, `details`, `status` (`OPEN`/`REVIEWED`/`RESOLVED`), `reviewedByUserId`, `reviewedAt`, timestamps.
- Risk thresholds (`riskShortNoticeHours`, `riskRepeatedCount`, `riskRepeatedWindowDays`) are nullable `AcademicYearSettings` columns; `null` disables the rule until thresholds are approved/configured.

### SessionHistory

- **Implemented in Milestone 7** (`session_history`): `id`, `sessionId`, `changeType` (`CANCELLED`/`RESCHEDULED`), `beforeData` (JSON), `afterData` (JSON), `actorUserId`, `createdAt` — official session change history shown on admin session detail.

## 9. Notifications, announcements and audit

### Notification

- `id`, `recipientUserId`, `type`, `channel` (`IN_APP`/`EMAIL`/`WEB_PUSH`), `title`, `body`, `relatedEntityType`, `relatedEntityId`, `scheduledAt`, `sentAt`, `status`, `failureDetails`, `idempotencyKey` (unique), timestamps.
- Recipient details for change-request events/admin alerts are **[OPEN]** (open decision 12).

### PushSubscription

- `id`, `userId`, `endpoint` (unique), `keys`, `createdAt`, `lastUsedAt`, `revokedAt`.

### Announcement

- `id`, `title`, `body`, `audienceType` (`ALL_STUDENTS`/`ALL_TUTORS`/`YEAR_STUDENTS`/`YEAR_TUTORS`/`SELECTED_USERS`), `academicYearId` (nullable), `authorUserId`, `sentAt`, `createdAt`.
- `AnnouncementRecipient`: `id`, `announcementId`, `userId`, `deliveryStatus`, `deliveredAt`.

### AuditLog

- `id`, `actorUserId`, `action`, `entityType`, `entityId`, `beforeData`, `afterData` (carefully scoped), `createdAt`.
- Never store passwords, tokens or unnecessary sensitive data.

## 10. Open decisions reflected in the model

1. **Academic term setup** — number of terms and who configures dates. `AcademicTerm` exists; no assumption of one term per year.
2. **Risk thresholds** — short-notice hours, repeated-count, lookback window. Stored as configurable settings, disabled until approved.
3. **Reminder delivery hour** — no hour assumed in code; jobs use configured local time.
4. **Student login** — `StudentProfile.userId` nullable so profiles can exist without credentials.
5. **Monthly commitment calculation** — store enough assignment/availability data; policy isolated behind a function.
6. **Session-note shape** — resolved by UI spec §8.6 as per student/tutor/session.
7. **Availability submission deadline** — not assumed; submission status stored, policy isolated.
8. **Session time model (midnight)** — not assumed.
9. **Notification recipients** — configurable per notification type.
10. **Detail fields/validation** for guardian/deposit/tutor LIFE fields — deferred; do not over-constrain schema.
