# 0003 — Time and timezone handling

Status: Accepted
Date: 2026-12-28
Related: `docs/implementation-plan.md` §4.1, §7–§8, §11

## Context

Business scheduling, reminders, month boundaries and attendance compliance use `Asia/Hong_Kong`. Persisted timestamps should be UTC. Sessions have local date and time values that must remain unambiguous after an approved reschedule.

## Decision

- Persist instants (createdAt, submittedAt, markedAt, sentAt, scheduledAt) as UTC timestamps.
- Persist session `date` as a calendar date (`YYYY-MM-DD`) plus `startTime`/`endTime` local times and an explicit `timezone` string (`Asia/Hong_Kong` by default).
- All calendar calculations (preceding Sunday, N days before next month, 10 PM session day, 18 hours after, month boundaries) go through `src/shared/time` using `Asia/Hong_Kong`.
- Tests for time rules use fixed instants and timezone-aware assertions.

## Consequences

- DST is not an issue for Hong Kong, but code must still use timezone-aware libraries/APIs, not host-local time.
- Session display always formats using the stored session timezone (business timezone).
