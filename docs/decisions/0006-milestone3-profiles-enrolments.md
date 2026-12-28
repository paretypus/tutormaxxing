# 0006 — Milestone 3 profiles, enrolments and year participation

Status: Accepted (provisional defaults for open profile-validation decisions)
Date: 2026-12-28
Related: `docs/implementation-plan.md` §3.3–3.4, §6.1–6.2, §16; `docs/ui_ux_fuctional_spec.md` §11–12, §22; supersedes ADR 0005 §1 in part

## Context

Milestone 3 introduces persistent tutor/student profiles and year-specific participation. Milestone 2 used a generic `AcademicYearMembership` table as a provisional year-access link. The plan's target model defines `TutorProfile`, `StudentProfile`, `TutorYearMembership` and `StudentEnrolment`, and the UI spec requires student statuses to be year-specific.

## Decisions

### 1. Profiles and accounts

- **TutorProfile** is 1:1 with an existing `User` account. Admins create a tutor either by:
  - creating a new user account + TutorProfile in one transaction (email, password, name, contact number), or
  - linking an existing account without a tutor profile. Linking ensures the account has the `TUTOR` role, which supports Admin + Tutor accounts.
- **StudentProfile** may exist with or without a login account (`userId` nullable) to respect open decision 4 (student account policy). When login email + password are both supplied at creation, a `STUDENT` user account is created and linked in the same transaction; supplying only one of the two is a validation error. Profiles created without login cannot sign in until an account policy for linking logins is designed.
- Tutor/student names: tutor name is `User.displayName` (editable via tutor profile update); student name is stored on the profile (and copied to `User.displayName` when a login is created).

### 2. Year participation and access

- `AcademicYearMembership` from Milestone 2 is retired (migrated: existing tutor rows → `TutorProfile` + `TutorYearMembership`; existing student rows → `StudentProfile` + `StudentEnrolment`).
- **Tutors**: active `TutorYearMembership` (`ACTIVE`) for a profile linked to the user grants year access. Removing a membership sets it `INACTIVE` (history preserved; re-adding reactivates the same row).
- **Students**: any `StudentEnrolment` row for a profile linked to the user grants year access, regardless of status (Trial/Active/Discontinued all participated; historical access preserved). A student cannot be enrolled twice in the same academic year (unique constraint).
- **Admins** retain global access without participation rows.
- Access is evaluated through `src/modules/academic-years/domain/policies.ts` (`canAccessAcademicYear`, `assertCanWriteAcademicYear`) with participation loaded by `src/modules/academic-years/application/access.ts`.

### 3. Student status lifecycle and thresholds

- Year-specific statuses: `TRIAL`, `ACTIVE`, `DISCONTINUED`. New enrolments start `TRIAL`.
- Admin action in MVP: mark an enrolment `DISCONTINUED` (records preserved; no delete).
- Trial → Active rule is implemented as a pure domain function `evaluateStudentStatusOnConfirmedAttendance` using the academic year's `studentMinSessions` setting. Auto-transition will be invoked when attendance confirmation exists (Milestone 6). If `studentMinSessions` is 0, auto-activation is disabled (avoids zero-attendance activation).
- Admin cannot manually set `ACTIVE`; only discontinuation is manual. `tutorMinSessionsPerMonth` remains stored/editable and is used in Milestone 4 commitment tracking.

### 4. Provisional profile validation (open decision 12)

- Student required: name, grade, school, English level (`BASIC` / `FUNCTIONAL_ENGLISH` / `EMI`). Optional: phone, guardian name/contact, deposit status (free text for now; detailed structure is open decision 10).
- Tutor required: contact number (max 50 chars) and account identity. `LIFE Group` / life-stage fields are deferred until confirmed (open decision 11) and are not in the schema yet.
- Historical profile/edit actions remain admin-only in this milestone; tutor/student views are read-only.

### 5. UI defaults (provisional)

- Student list: search + filters for academic year, grade, English level, and year-specific status; cards show profile, English level, login status, and enrolment badges.
- Tutor list: search + academic-year filter; cards show contact number and active year badges.
- Student detail shows enrolments and discontinue action; tutor detail shows active year memberships with add/remove controls.
- Attendance progress, notes and pairing history placeholders remain until their milestones.
