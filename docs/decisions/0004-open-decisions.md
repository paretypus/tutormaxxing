# 0004 — Open product decisions register

Status: Open
Date: 2026-12-28
Related: `docs/implementation-plan.md` §16, `docs/ui_ux_fuctional_spec.md` §22

Track unresolved decisions here. Do not invent behaviour that affects the list below; isolate policy-dependent logic behind domain functions/policies and use explicit config where feasible.

| #   | Decision                                                                           | Where it matters                      | Current handling                                                |
| --- | ---------------------------------------------------------------------------------- | ------------------------------------- | --------------------------------------------------------------- |
| 1   | Academic term setup: number of terms, who configures term dates                    | Term model, attendance compliance     | `AcademicTerm` entity; admin-managed; no single-term assumption |
| 2   | Risk thresholds: short-notice hours, repeated-reschedule count, lookback window    | Change-request flags                  | Configurable settings; rule disabled until approved             |
| 3   | Local delivery hour for preceding-Sunday and 24h session reminders                 | Notification scheduler                | No hardcoded hour; configured value required                    |
| 4   | Student account policy: must every student profile have login credentials?         | StudentProfile.userId nullability     | Nullable userId; profiles can exist without login               |
| 5   | Exact student-facing session detail scope                                          | Student portal                        | Only confirmed attendance/session info shown; no tutor notes    |
| 6   | Session-note shape                                                                 | Notes model                           | Resolved by UI spec §8.6: per student/tutor/session             |
| 7   | Monthly tutor commitment calculation basis (available/assigned/approved/conducted) | Admin dashboard, cancellation warning | Data model supports all; single policy function TBD             |
| 8   | Availability submission deadline and late-submission behaviour                     | Availability submission               | Submission state stored; deadline policy TBD                    |
| 9   | Whether sessions crossing midnight are allowed                                     | Session time model/validation         | Not assumed; validate later                                     |
| 10  | Exact recipients for each change-request event and admin alert                     | Notifications                         | Per-type recipient config; TBD                                  |
| 11  | Detailed guardian/deposit field structure and validation                           | Student profile                       | Store flexible data; validation TBD                             |
| 12  | Retain LIFE Group / life-stage fields?                                             | Tutor profile                         | Fields optional until confirmed                                 |
| 13  | Cancellation form optional fields beyond reason + checkbox                         | Cancellation UI/API                   | Reason + mandatory checkbox confirmed; extras TBD               |
| 14  | Account deactivation and password reset policy                                     | Phase 1                               | Out of MVP scope                                                |

Status values: `OPEN`, `PROPOSED`, `APPROVED`, `DEFERRED`, `RESOLVED`.
