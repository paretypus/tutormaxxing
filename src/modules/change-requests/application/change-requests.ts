import { Prisma } from "@prisma/client";
import { prisma } from "@/src/shared/database/prisma";
import {
  ConflictError,
  ForbiddenError,
  NotFoundError,
  ValidationError,
} from "@/src/shared/errors/app-error";
import { zodFieldErrors } from "@/src/shared/validation/zod";
import {
  businessDateTimeToUtc,
  dbDateToIsoDate,
  isoDateToDbDate,
  isEndTimeAfterStartTime,
  monthDateRange,
  timeToMinutes,
  todayIsoDateInBusinessTimezone,
} from "@/src/shared/time/calendar";
import { hasRole, type Actor } from "@/src/modules/identity";
import type { AcademicYearStatus } from "@/src/modules/academic-years/domain/status";
import type { SessionStatus } from "@/src/modules/sessions/domain/status";
import {
  CHANGE_REQUEST_STATUS_LABELS,
  CHANGE_REQUEST_TYPE_LABELS,
  formatNoticeDuration,
  type ChangeRequestStatus,
  type ChangeRequestType,
  type RiskFlagStatus,
} from "../domain/status";
import {
  cancellationRequestSchema,
  rescheduleRequestSchema,
  reviewChangeRequestSchema,
  updateRiskFlagSchema,
} from "../validation/schemas";

export interface SessionSnapshot {
  date: string;
  startTime: string;
  endTime: string;
  status: string;
  capacity: number;
  termId: string | null;
  academicYearId: string;
}

export interface RiskFlagView {
  id: string;
  ruleCode: string;
  severity: string;
  details: string | null;
  status: RiskFlagStatus;
  reviewedAt: Date | null;
}

export interface CommitmentWarning {
  wouldFallBelowMinimum: boolean;
  minimumSessions: number;
  assignedSessionsAfter: number;
  month: string;
}

export interface RescheduleOptionView {
  sessionId: string;
  date: string;
  startTime: string;
  endTime: string;
}

export interface TutorChangeRequestContext {
  session: {
    id: string;
    date: string;
    startTime: string;
    endTime: string;
    status: SessionStatus;
    academicYearId: string;
    academicYearName: string;
    academicYearStatus: AcademicYearStatus;
  };
  canRequest: boolean;
  blockReason: string | null;
  noticeMinutes: number;
  commitmentWarning: CommitmentWarning;
  currentAvailabilityOnDate: boolean | null;
}

export interface TutorChangeRequestView {
  id: string;
  type: ChangeRequestType;
  status: ChangeRequestStatus;
  reason: string;
  createdAt: Date;
  academicYearName: string | null;
  session: {
    id: string;
    date: string;
    startTime: string;
    endTime: string;
    status: SessionStatus;
    original: SessionSnapshot | null;
  } | null;
  availability: { date: string | null; requestedAvailability: boolean } | null;
  proposed: { date: string | null; startTime: string | null; endTime: string | null } | null;
  noticeMinutes: number | null;
  commitmentWarningTriggered: boolean;
  adminNote: string | null;
  reviewedAt: Date | null;
  flags: RiskFlagView[];
}

export interface AdminChangeRequestView {
  id: string;
  type: ChangeRequestType;
  status: ChangeRequestStatus;
  reason: string;
  createdAt: Date;
  requestedBy: { id: string; name: string; email: string };
  session: {
    id: string;
    date: string;
    startTime: string;
    endTime: string;
    status: SessionStatus;
    academicYearName: string;
  } | null;
  availability: {
    academicYearId: string | null;
    academicYearName: string;
    date: string | null;
    requestedAvailability: boolean;
  } | null;
  proposed: { date: string | null; startTime: string | null; endTime: string | null } | null;
  noticeMinutes: number | null;
  commitmentWarningTriggered: boolean;
  leadAgreementConfirmed: boolean;
  originalSessionSnapshot: SessionSnapshot | null;
  adminNote: string | null;
  reviewedByName: string | null;
  reviewedAt: Date | null;
  flags: RiskFlagView[];
  recentRequests: Array<{
    id: string;
    type: ChangeRequestType;
    status: ChangeRequestStatus;
    createdAt: Date;
    summary: string;
  }>;
}

export interface SessionHistoryView {
  id: string;
  changeType: "CANCELLED" | "RESCHEDULED";
  beforeData: unknown;
  afterData: unknown;
  actorName: string;
  createdAt: Date;
}

function requireAdmin(actor: Actor): void {
  if (!hasRole(actor, "ADMIN")) {
    throw new ForbiddenError();
  }
}

async function requireTutorProfile(actor: Actor) {
  if (!hasRole(actor, "TUTOR")) {
    throw new ForbiddenError();
  }
  const profile = await prisma.tutorProfile.findUnique({ where: { userId: actor.id } });
  if (!profile) {
    throw new NotFoundError("Tutor profile not found");
  }
  return profile;
}

function toSessionSnapshot(session: {
  date: Date;
  startTime: string;
  endTime: string;
  status: string;
  capacity: number;
  termId: string | null;
  academicYearId: string;
}): SessionSnapshot {
  return {
    date: dbDateToIsoDate(session.date),
    startTime: session.startTime,
    endTime: session.endTime,
    status: session.status,
    capacity: session.capacity,
    termId: session.termId,
    academicYearId: session.academicYearId,
  };
}

function parseSnapshot(value: Prisma.JsonValue | null): SessionSnapshot | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    return null;
  }
  const record = value as Record<string, unknown>;
  if (
    typeof record.date !== "string" ||
    typeof record.startTime !== "string" ||
    typeof record.endTime !== "string" ||
    typeof record.status !== "string" ||
    typeof record.capacity !== "number" ||
    typeof record.academicYearId !== "string"
  ) {
    return null;
  }
  return {
    date: record.date,
    startTime: record.startTime,
    endTime: record.endTime,
    status: record.status,
    capacity: record.capacity,
    termId: typeof record.termId === "string" ? record.termId : null,
    academicYearId: record.academicYearId,
  };
}

async function loadTutorRequestSession(actor: Actor, sessionId: string) {
  const profile = await requireTutorProfile(actor);
  const session = await prisma.session.findUnique({
    where: { id: sessionId },
    include: { academicYear: { include: { settings: true } }, term: true },
  });
  if (!session) {
    throw new NotFoundError("Session not found");
  }

  const assignment = await prisma.sessionAssignment.findFirst({
    where: { sessionId, tutorProfileId: profile.id, status: "CONFIRMED" },
  });
  if (!assignment) {
    throw new ForbiddenError("You are not assigned to this session");
  }

  if (session.academicYear.status !== "ACTIVE") {
    throw new ForbiddenError("Historical academic years are read-only");
  }

  const membership = await prisma.tutorYearMembership.findUnique({
    where: {
      academicYearId_tutorProfileId: {
        academicYearId: session.academicYearId,
        tutorProfileId: profile.id,
      },
    },
  });
  if (!membership || membership.status !== "ACTIVE") {
    throw new ForbiddenError("You are not an active tutor for this academic year");
  }

  return { profile, session };
}

function getRequestBlockReason(
  session: { status: string; date: Date; startTime: string },
  now: Date,
): string | null {
  if (session.status === "CANCELLED") {
    return "This session is already cancelled.";
  }
  if (session.status === "COMPLETED") {
    return "Completed sessions cannot be changed.";
  }
  const startUtc = businessDateTimeToUtc(dbDateToIsoDate(session.date), session.startTime);
  if (startUtc.getTime() <= now.getTime()) {
    return "Only upcoming sessions can be changed.";
  }
  return null;
}

function calculateNoticeMinutes(now: Date, sessionDate: Date, startTime: string): number {
  const startUtc = businessDateTimeToUtc(dbDateToIsoDate(sessionDate), startTime);
  return Math.max(0, Math.floor((startUtc.getTime() - now.getTime()) / 60000));
}

async function getRescheduleOptions(
  tutorProfileId: string,
  session: {
    id: string;
    academicYearId: string;
    termId: string | null;
    term: { startDate: Date; endDate: Date } | null;
  },
  now: Date,
): Promise<RescheduleOptionView[]> {
  const candidates = await prisma.session.findMany({
    where: {
      academicYearId: session.academicYearId,
      id: { not: session.id },
      status: { in: ["PLANNED", "OPEN"] },
    },
    orderBy: [{ date: "asc" }, { startTime: "asc" }],
  });
  if (candidates.length === 0) {
    return [];
  }

  const upcoming = candidates.filter(
    (candidate) =>
      businessDateTimeToUtc(dbDateToIsoDate(candidate.date), candidate.startTime).getTime() >
      now.getTime(),
  );
  if (upcoming.length === 0) {
    return [];
  }

  const candidateDates = Array.from(new Set(upcoming.map((candidate) => candidate.date)));
  const availabilityRows = await prisma.tutorAvailability.findMany({
    where: {
      available: true,
      date: { in: candidateDates },
      submission: {
        academicYearId: session.academicYearId,
        tutorProfileId,
        status: "SUBMITTED",
      },
    },
    select: { date: true },
  });

  const availableDates = new Set(availabilityRows.map((item) => dbDateToIsoDate(item.date)));
  const termStart = session.termId && session.term ? dbDateToIsoDate(session.term.startDate) : null;
  const termEnd = session.termId && session.term ? dbDateToIsoDate(session.term.endDate) : null;

  return upcoming
    .filter((candidate) => {
      const dateIso = dbDateToIsoDate(candidate.date);
      if (availableDates.has(dateIso)) {
        return false;
      }
      if (termStart && termEnd && (dateIso < termStart || dateIso > termEnd)) {
        return false;
      }
      return true;
    })
    .map((candidate) => ({
      sessionId: candidate.id,
      date: dbDateToIsoDate(candidate.date),
      startTime: candidate.startTime,
      endTime: candidate.endTime,
    }));
}

async function calculateCommitmentWarning(
  tutorProfileId: string,
  session: {
    id: string;
    academicYearId: string;
    date: Date;
    academicYear: { settings: { tutorMinSessionsPerMonth: number } | null };
  },
): Promise<CommitmentWarning> {
  const month = dbDateToIsoDate(session.date).slice(0, 7);
  const range = monthDateRange(month);
  const assignedSessionsAfter = await prisma.session.count({
    where: {
      academicYearId: session.academicYearId,
      id: { not: session.id },
      status: { not: "CANCELLED" },
      date: {
        gte: isoDateToDbDate(range.startDate),
        lte: isoDateToDbDate(range.endDate),
      },
      assignments: { some: { tutorProfileId, status: "CONFIRMED" } },
    },
  });
  const minimumSessions = session.academicYear.settings?.tutorMinSessionsPerMonth ?? 2;
  return {
    wouldFallBelowMinimum: minimumSessions > 0 && assignedSessionsAfter < minimumSessions,
    minimumSessions,
    assignedSessionsAfter,
    month,
  };
}

async function hasPendingRequestForSession(
  userId: string,
  sessionId: string,
  excludeRequestId?: string,
): Promise<boolean> {
  const count = await prisma.sessionChangeRequest.count({
    where: {
      requestedByUserId: userId,
      sessionId,
      type: { in: ["CANCELLATION", "RESCHEDULE"] },
      status: "PENDING",
      ...(excludeRequestId ? { id: { not: excludeRequestId } } : {}),
    },
  });
  return count > 0;
}

async function validateProposedSlot(
  session: {
    termId: string | null;
    term: { startDate: Date; endDate: Date } | null;
    academicYear: { startDate: Date; endDate: Date };
  },
  proposedDate: string,
  proposedStartTime: string,
  proposedEndTime: string,
): Promise<void> {
  if (!isEndTimeAfterStartTime(proposedStartTime, proposedEndTime)) {
    throw new ValidationError("End time must be after the start time", {
      proposedEndTime: ["End time must be after the start time"],
    });
  }

  const yearStart = dbDateToIsoDate(session.academicYear.startDate);
  const yearEnd = dbDateToIsoDate(session.academicYear.endDate);
  if (proposedDate < yearStart || proposedDate > yearEnd) {
    throw new ValidationError("Proposed date must be within the academic year", {
      proposedDate: ["Proposed date must be within the academic year"],
    });
  }

  if (session.termId) {
    if (!session.term) {
      throw new ValidationError("The session's term could not be found", {
        proposedDate: ["The session's term could not be found"],
      });
    }
    const termStart = dbDateToIsoDate(session.term.startDate);
    const termEnd = dbDateToIsoDate(session.term.endDate);
    if (proposedDate < termStart || proposedDate > termEnd) {
      throw new ValidationError("Proposed date must be within the session's term", {
        proposedDate: ["Proposed date must be within the session's term"],
      });
    }
  }
}

async function createRiskFlags(
  tx: Prisma.TransactionClient,
  context: {
    changeRequestId: string;
    actorUserId: string;
    tutorProfileId: string;
    session: {
      id: string;
      academicYearId: string;
      date: Date;
      startTime: string;
      endTime: string;
    };
    settings: {
      riskShortNoticeHours: number | null;
      riskRepeatedCount: number | null;
      riskRepeatedWindowDays: number | null;
    } | null;
    kind: "RESCHEDULE" | "CANCELLATION";
    noticeMinutes: number;
    proposedDate?: string;
    proposedStartTime?: string;
    proposedEndTime?: string;
    now: Date;
  },
): Promise<void> {
  const flags: Array<{ ruleCode: string; severity: string; details: string }> = [];
  const settings = context.settings;

  if (
    settings?.riskShortNoticeHours != null &&
    settings.riskShortNoticeHours > 0 &&
    context.noticeMinutes < settings.riskShortNoticeHours * 60
  ) {
    flags.push({
      ruleCode: "SHORT_NOTICE",
      severity: "WARNING",
      details: `Notice of ${formatNoticeDuration(context.noticeMinutes)} is below the configured ${settings.riskShortNoticeHours}h short-notice threshold.`,
    });
  }

  if (
    settings?.riskRepeatedCount != null &&
    settings.riskRepeatedCount > 0 &&
    settings.riskRepeatedWindowDays != null &&
    settings.riskRepeatedWindowDays > 0
  ) {
    const windowStart = new Date(
      context.now.getTime() - settings.riskRepeatedWindowDays * 24 * 60 * 60 * 1000,
    );
    const recentCount = await tx.sessionChangeRequest.count({
      where: {
        requestedByUserId: context.actorUserId,
        type: { in: ["CANCELLATION", "RESCHEDULE"] },
        createdAt: { gte: windowStart },
      },
    });
    if (recentCount >= settings.riskRepeatedCount) {
      flags.push({
        ruleCode: "REPEATED_RESCHEDULING",
        severity: "WARNING",
        details: `${recentCount} cancellation/reschedule request(s) within ${settings.riskRepeatedWindowDays} day(s) (configured threshold ${settings.riskRepeatedCount}).`,
      });
    }
  }

  if (
    context.kind === "RESCHEDULE" &&
    context.proposedDate &&
    context.proposedStartTime &&
    context.proposedEndTime
  ) {
    const otherAssignments = await tx.sessionAssignment.findMany({
      where: {
        tutorProfileId: context.tutorProfileId,
        status: "CONFIRMED",
        sessionId: { not: context.session.id },
        session: {
          academicYearId: context.session.academicYearId,
          status: { not: "CANCELLED" },
          date: isoDateToDbDate(context.proposedDate),
        },
      },
      include: { session: { select: { date: true, startTime: true, endTime: true } } },
    });
    const proposedStart = timeToMinutes(context.proposedStartTime);
    const proposedEnd = timeToMinutes(context.proposedEndTime);
    const conflicts = otherAssignments.filter(
      ({ session: other }) =>
        proposedStart < timeToMinutes(other.endTime) &&
        proposedEnd > timeToMinutes(other.startTime),
    );
    if (conflicts.length > 0) {
      const details = `Proposed slot overlaps another assigned session: ${conflicts
        .map(
          ({ session: other }) =>
            `${dbDateToIsoDate(other.date)} ${other.startTime}-${other.endTime}`,
        )
        .join(", ")}.`;
      flags.push({
        ruleCode: "SCHEDULING_CONFLICT",
        severity: "WARNING",
        details,
      });
    }
  }

  for (const flag of flags) {
    await tx.sessionChangeRiskFlag.create({
      data: {
        changeRequestId: context.changeRequestId,
        ruleCode: flag.ruleCode,
        severity: flag.severity,
        details: flag.details,
      },
    });
  }
}

export async function getTutorChangeRequestContext(
  actor: Actor,
  sessionId: string,
): Promise<TutorChangeRequestContext> {
  const { profile, session } = await loadTutorRequestSession(actor, sessionId);
  const now = new Date();
  let blockReason = getRequestBlockReason(session, now);
  if (!blockReason && (await hasPendingRequestForSession(actor.id, sessionId))) {
    blockReason = "You already have a pending change request for this session.";
  }
  const noticeMinutes = calculateNoticeMinutes(now, session.date, session.startTime);
  const commitmentWarning = await calculateCommitmentWarning(profile.id, session);

  const month = dbDateToIsoDate(session.date).slice(0, 7);
  const submission = await prisma.tutorAvailabilitySubmission.findUnique({
    where: {
      academicYearId_tutorProfileId_month: {
        academicYearId: session.academicYearId,
        tutorProfileId: profile.id,
        month,
      },
    },
    include: { availabilities: true },
  });

  let currentAvailabilityOnDate: boolean | null = null;
  if (submission && submission.status === "SUBMITTED") {
    const sessionDateIso = dbDateToIsoDate(session.date);
    currentAvailabilityOnDate = submission.availabilities.some(
      (availability) =>
        availability.available && dbDateToIsoDate(availability.date) === sessionDateIso,
    );
    if (!blockReason) {
      const pendingAvailabilityChange = await prisma.sessionChangeRequest.findFirst({
        where: {
          requestedByUserId: actor.id,
          type: "AVAILABILITY_CHANGE",
          status: "PENDING",
          availabilityDate: session.date,
        },
      });
      if (pendingAvailabilityChange) {
        blockReason = "You already have a pending availability change request for this date.";
      }
    }
  } else if (!blockReason) {
    blockReason =
      "Submit your availability for this month before requesting an availability change.";
  }

  return {
    session: {
      id: session.id,
      date: dbDateToIsoDate(session.date),
      startTime: session.startTime,
      endTime: session.endTime,
      status: session.status as SessionStatus,
      academicYearId: session.academicYearId,
      academicYearName: session.academicYear.name,
      academicYearStatus: session.academicYear.status as AcademicYearStatus,
    },
    canRequest: blockReason === null,
    blockReason,
    noticeMinutes,
    commitmentWarning,
    currentAvailabilityOnDate,
  };
}

export async function createRescheduleRequest(
  actor: Actor,
  input: unknown,
): Promise<{ id: string }> {
  const parsed = rescheduleRequestSchema.safeParse(input);
  if (!parsed.success) {
    throw new ValidationError("Invalid reschedule request", zodFieldErrors(parsed.error));
  }

  const { sessionId, targetSessionId, reason } = parsed.data;
  const { profile, session } = await loadTutorRequestSession(actor, sessionId);
  const now = new Date();
  const blockReason = getRequestBlockReason(session, now);
  if (blockReason) {
    throw new ValidationError(blockReason, { sessionId: [blockReason] });
  }
  if (await hasPendingRequestForSession(actor.id, sessionId)) {
    const message = "You already have a pending change request for this session";
    throw new ConflictError(message, { sessionId: [message] });
  }

  const options = await getRescheduleOptions(profile.id, session, now);
  const target = options.find((option) => option.sessionId === targetSessionId);
  if (!target) {
    const message = "Select one of the next available sessions";
    throw new ValidationError(message, { targetSessionId: [message] });
  }

  const proposedDate = target.date;
  const proposedStartTime = target.startTime;
  const proposedEndTime = target.endTime;

  await validateProposedSlot(session, proposedDate, proposedStartTime, proposedEndTime);

  const originalDate = dbDateToIsoDate(session.date);
  if (
    proposedDate === originalDate &&
    proposedStartTime === session.startTime &&
    proposedEndTime === session.endTime
  ) {
    const message = "Proposed slot must be different from the original slot";
    throw new ValidationError(message, { targetSessionId: [message] });
  }

  const noticeMinutes = calculateNoticeMinutes(now, session.date, session.startTime);
  const snapshot = toSessionSnapshot(session);

  const request = await prisma.$transaction(async (tx) => {
    const created = await tx.sessionChangeRequest.create({
      data: {
        sessionId,
        academicYearId: session.academicYearId,
        requestedByUserId: actor.id,
        type: "RESCHEDULE",
        status: "PENDING",
        reason,
        proposedDate: isoDateToDbDate(proposedDate),
        proposedStartTime,
        proposedEndTime,
        noticeMinutes,
        commitmentWarningTriggered: false,
        originalSessionSnapshot: snapshot as unknown as Prisma.InputJsonValue,
        leadAgreementConfirmed: false,
      },
    });
    await createRiskFlags(tx, {
      changeRequestId: created.id,
      actorUserId: actor.id,
      tutorProfileId: profile.id,
      session,
      settings: session.academicYear.settings,
      kind: "RESCHEDULE",
      noticeMinutes,
      proposedDate,
      proposedStartTime,
      proposedEndTime,
      now,
    });
    return created;
  });

  return { id: request.id };
}

export async function createCancellationRequest(
  actor: Actor,
  input: unknown,
): Promise<{ id: string; commitmentWarningTriggered: boolean }> {
  const parsed = cancellationRequestSchema.safeParse(input);
  if (!parsed.success) {
    throw new ValidationError("Invalid cancellation request", zodFieldErrors(parsed.error));
  }

  const { sessionId, reason, leadAgreementConfirmed } = parsed.data;
  if (!leadAgreementConfirmed) {
    const message =
      "You must confirm you have spoken with SHINE leads and obtained their agreement";
    throw new ValidationError(message, { leadAgreementConfirmed: [message] });
  }

  const { profile, session } = await loadTutorRequestSession(actor, sessionId);
  const now = new Date();
  const blockReason = getRequestBlockReason(session, now);
  if (blockReason) {
    throw new ValidationError(blockReason, { sessionId: [blockReason] });
  }
  if (await hasPendingRequestForSession(actor.id, sessionId)) {
    const message = "You already have a pending change request for this session";
    throw new ConflictError(message, { sessionId: [message] });
  }

  const noticeMinutes = calculateNoticeMinutes(now, session.date, session.startTime);
  const commitment = await calculateCommitmentWarning(profile.id, session);
  const snapshot = toSessionSnapshot(session);

  const request = await prisma.$transaction(async (tx) => {
    const created = await tx.sessionChangeRequest.create({
      data: {
        sessionId,
        academicYearId: session.academicYearId,
        requestedByUserId: actor.id,
        type: "CANCELLATION",
        status: "PENDING",
        reason,
        leadAgreementConfirmed: true,
        noticeMinutes,
        commitmentWarningTriggered: commitment.wouldFallBelowMinimum,
        originalSessionSnapshot: snapshot as unknown as Prisma.InputJsonValue,
      },
    });
    await createRiskFlags(tx, {
      changeRequestId: created.id,
      actorUserId: actor.id,
      tutorProfileId: profile.id,
      session,
      settings: session.academicYear.settings,
      kind: "CANCELLATION",
      noticeMinutes,
      now,
    });
    return created;
  });

  return { id: request.id, commitmentWarningTriggered: commitment.wouldFallBelowMinimum };
}

function mapRiskFlags(
  flags: Array<{
    id: string;
    ruleCode: string;
    severity: string;
    details: string | null;
    status: string;
    reviewedAt: Date | null;
  }>,
): RiskFlagView[] {
  return flags.map((flag) => ({
    id: flag.id,
    ruleCode: flag.ruleCode,
    severity: flag.severity,
    details: flag.details,
    status: flag.status as RiskFlagStatus,
    reviewedAt: flag.reviewedAt,
  }));
}

export async function listTutorChangeRequests(actor: Actor): Promise<TutorChangeRequestView[]> {
  const profile = await requireTutorProfile(actor);
  const requests = await prisma.sessionChangeRequest.findMany({
    where: { requestedByUserId: actor.id },
    include: {
      session: {
        select: { id: true, date: true, startTime: true, endTime: true, status: true },
      },
      academicYear: { select: { name: true } },
      riskFlags: { orderBy: { createdAt: "asc" } },
    },
    orderBy: { createdAt: "desc" },
  });

  void profile;

  return requests.map((request) => ({
    id: request.id,
    type: request.type as ChangeRequestType,
    status: request.status as ChangeRequestStatus,
    reason: request.reason,
    createdAt: request.createdAt,
    academicYearName: request.academicYear?.name ?? null,
    session: request.session
      ? {
          id: request.session.id,
          date: dbDateToIsoDate(request.session.date),
          startTime: request.session.startTime,
          endTime: request.session.endTime,
          status: request.session.status as SessionStatus,
          original: parseSnapshot(request.originalSessionSnapshot),
        }
      : null,
    availability:
      request.type === "AVAILABILITY_CHANGE"
        ? {
            date: request.availabilityDate ? dbDateToIsoDate(request.availabilityDate) : null,
            requestedAvailability: Boolean(request.requestedAvailability),
          }
        : null,
    proposed:
      request.type === "RESCHEDULE"
        ? {
            date: request.proposedDate ? dbDateToIsoDate(request.proposedDate) : null,
            startTime: request.proposedStartTime,
            endTime: request.proposedEndTime,
          }
        : null,
    noticeMinutes: request.noticeMinutes,
    commitmentWarningTriggered: request.commitmentWarningTriggered,
    adminNote: request.adminNote,
    reviewedAt: request.reviewedAt,
    flags: mapRiskFlags(request.riskFlags),
  }));
}

export async function listAdminChangeRequests(actor: Actor): Promise<AdminChangeRequestView[]> {
  requireAdmin(actor);
  const requests = await prisma.sessionChangeRequest.findMany({
    include: {
      session: {
        select: {
          id: true,
          date: true,
          startTime: true,
          endTime: true,
          status: true,
          academicYear: { select: { name: true } },
        },
      },
      academicYear: { select: { name: true } },
      requestedBy: { select: { id: true, displayName: true, email: true } },
      reviewedBy: { select: { displayName: true } },
      riskFlags: { orderBy: { createdAt: "asc" } },
    },
    orderBy: { createdAt: "desc" },
  });

  const sessionRequestsByUser = new Map<string, typeof requests>();
  for (const request of requests) {
    if (request.type === "AVAILABILITY_CHANGE") {
      continue;
    }
    const list = sessionRequestsByUser.get(request.requestedByUserId) ?? [];
    list.push(request);
    sessionRequestsByUser.set(request.requestedByUserId, list);
  }

  return requests.map((request) => {
    const recent = (sessionRequestsByUser.get(request.requestedByUserId) ?? [])
      .filter((item) => item.id !== request.id)
      .slice(0, 5)
      .map((item) => {
        const dateLabel = item.session
          ? dbDateToIsoDate(item.session.date)
          : item.availabilityDate
            ? dbDateToIsoDate(item.availabilityDate)
            : "—";
        return {
          id: item.id,
          type: item.type as ChangeRequestType,
          status: item.status as ChangeRequestStatus,
          createdAt: item.createdAt,
          summary: `${CHANGE_REQUEST_TYPE_LABELS[item.type as ChangeRequestType]} · ${dateLabel} · ${
            CHANGE_REQUEST_STATUS_LABELS[item.status as ChangeRequestStatus]
          }`,
        };
      });

    return {
      id: request.id,
      type: request.type as ChangeRequestType,
      status: request.status as ChangeRequestStatus,
      reason: request.reason,
      createdAt: request.createdAt,
      requestedBy: {
        id: request.requestedBy.id,
        name: request.requestedBy.displayName,
        email: request.requestedBy.email,
      },
      session: request.session
        ? {
            id: request.session.id,
            date: dbDateToIsoDate(request.session.date),
            startTime: request.session.startTime,
            endTime: request.session.endTime,
            status: request.session.status as SessionStatus,
            academicYearName: request.session.academicYear.name,
          }
        : null,
      availability:
        request.type === "AVAILABILITY_CHANGE"
          ? {
              academicYearId: request.academicYearId,
              academicYearName: request.academicYear?.name ?? "",
              date: request.availabilityDate ? dbDateToIsoDate(request.availabilityDate) : null,
              requestedAvailability: Boolean(request.requestedAvailability),
            }
          : null,
      proposed:
        request.type === "RESCHEDULE"
          ? {
              date: request.proposedDate ? dbDateToIsoDate(request.proposedDate) : null,
              startTime: request.proposedStartTime,
              endTime: request.proposedEndTime,
            }
          : null,
      noticeMinutes: request.noticeMinutes,
      commitmentWarningTriggered: request.commitmentWarningTriggered,
      leadAgreementConfirmed: request.leadAgreementConfirmed,
      originalSessionSnapshot: parseSnapshot(request.originalSessionSnapshot),
      adminNote: request.adminNote,
      reviewedByName: request.reviewedBy?.displayName ?? null,
      reviewedAt: request.reviewedAt,
      flags: mapRiskFlags(request.riskFlags),
      recentRequests: recent,
    };
  });
}

export async function reviewChangeRequest(
  actor: Actor,
  input: unknown,
): Promise<{
  id: string;
  status: "APPROVED" | "REJECTED";
  removedAssignments: number;
}> {
  requireAdmin(actor);
  const parsed = reviewChangeRequestSchema.safeParse(input);
  if (!parsed.success) {
    throw new ValidationError("Invalid review", zodFieldErrors(parsed.error));
  }

  const { requestId, decision } = parsed.data;
  const adminNote = (parsed.data as { adminNote?: string }).adminNote ?? null;

  return prisma.$transaction(async (tx) => {
    await tx.$queryRaw`SELECT "id" FROM "session_change_requests" WHERE "id" = ${requestId} FOR UPDATE`;
    const request = await tx.sessionChangeRequest.findUnique({
      where: { id: requestId },
      include: {
        session: {
          include: {
            academicYear: { include: { settings: true } },
            term: true,
          },
        },
        riskFlags: true,
      },
    });
    if (!request) {
      throw new NotFoundError("Change request not found");
    }
    if (request.status !== "PENDING") {
      throw new ConflictError("This request has already been reviewed");
    }

    const now = new Date();

    if (decision === "REJECT") {
      await tx.sessionChangeRequest.update({
        where: { id: requestId },
        data: {
          status: "REJECTED",
          reviewedByUserId: actor.id,
          reviewedAt: now,
          adminNote,
        },
      });
      return { id: requestId, status: "REJECTED" as const, removedAssignments: 0 };
    }

    let removedAssignments = 0;

    if (request.type === "AVAILABILITY_CHANGE") {
      const availabilityDate = request.availabilityDate;
      const academicYearId = request.academicYearId;
      const requestedAvailability = request.requestedAvailability;
      if (!availabilityDate || !academicYearId || requestedAvailability === null) {
        throw new ValidationError("Availability change request is missing required details");
      }
      const profile = await tx.tutorProfile.findUnique({
        where: { userId: request.requestedByUserId },
      });
      if (!profile) {
        throw new ValidationError("Tutor profile for this request was not found");
      }
      const month = dbDateToIsoDate(availabilityDate).slice(0, 7);
      const submission = await tx.tutorAvailabilitySubmission.findUnique({
        where: {
          academicYearId_tutorProfileId_month: {
            academicYearId,
            tutorProfileId: profile.id,
            month,
          },
        },
      });
      if (!submission || submission.status !== "SUBMITTED") {
        throw new ValidationError("Availability submission is no longer in a submitted state");
      }
      if (requestedAvailability) {
        await tx.tutorAvailability.upsert({
          where: {
            submissionId_date: {
              submissionId: submission.id,
              date: availabilityDate,
            },
          },
          create: {
            submissionId: submission.id,
            date: availabilityDate,
            available: true,
          },
          update: { available: true },
        });
      } else {
        await tx.tutorAvailability.updateMany({
          where: { submissionId: submission.id, date: availabilityDate },
          data: { available: false },
        });

        // Approving "mark unavailable" removes the tutor's confirmed assignments
        // for non-cancelled sessions on that date (today or later). Past sessions
        // and existing attendance/notes are preserved.
        const availabilityDateIso = dbDateToIsoDate(availabilityDate);
        if (availabilityDateIso >= todayIsoDateInBusinessTimezone()) {
          const affectedSessionIds = await tx.session.findMany({
            where: {
              academicYearId,
              date: availabilityDate,
              status: { not: "CANCELLED" },
            },
            select: { id: true },
          });
          for (const session of affectedSessionIds) {
            await tx.$queryRaw`SELECT "id" FROM "sessions" WHERE "id" = ${session.id} FOR UPDATE`;
          }
          const affectedAssignments = await tx.sessionAssignment.findMany({
            where: {
              tutorProfileId: profile.id,
              status: "CONFIRMED",
              session: {
                academicYearId,
                date: availabilityDate,
                status: { not: "CANCELLED" },
              },
            },
            select: { id: true, sessionId: true, studentEnrolmentId: true },
          });
          if (affectedAssignments.length > 0) {
            await tx.sessionAssignment.updateMany({
              where: { id: { in: affectedAssignments.map((item) => item.id) } },
              data: { status: "REMOVED" },
            });
            await tx.sessionAssignmentHistory.createMany({
              data: affectedAssignments.map((item) => ({
                sessionId: item.sessionId,
                studentEnrolmentId: item.studentEnrolmentId,
                tutorProfileId: profile.id,
                action: "REMOVED",
                actorUserId: actor.id,
              })),
            });
            removedAssignments = affectedAssignments.length;
          }
        }
      }
    } else if (request.type === "CANCELLATION") {
      if (!request.session) {
        throw new ValidationError("Session for this request was not found");
      }
      await tx.$queryRaw`SELECT "id" FROM "sessions" WHERE "id" = ${request.session.id} FOR UPDATE`;
      const session = await tx.session.findUniqueOrThrow({ where: { id: request.session.id } });
      if (session.status === "CANCELLED") {
        throw new ValidationError("Session is already cancelled");
      }
      const beforeData =
        parseSnapshot(request.originalSessionSnapshot) ?? toSessionSnapshot(session);
      await tx.session.update({
        where: { id: session.id },
        data: { status: "CANCELLED" },
      });
      await tx.sessionHistory.create({
        data: {
          sessionId: session.id,
          changeType: "CANCELLED",
          beforeData: beforeData as unknown as Prisma.InputJsonValue,
          afterData: {
            ...beforeData,
            status: "CANCELLED",
          } as unknown as Prisma.InputJsonValue,
          actorUserId: actor.id,
        },
      });
    } else if (request.type === "RESCHEDULE") {
      if (!request.session) {
        throw new ValidationError("Session for this request was not found");
      }
      if (!request.proposedDate || !request.proposedStartTime || !request.proposedEndTime) {
        throw new ValidationError("Reschedule request is missing proposed slot details");
      }
      await tx.$queryRaw`SELECT "id" FROM "sessions" WHERE "id" = ${request.session.id} FOR UPDATE`;
      const session = await tx.session.findUniqueOrThrow({
        where: { id: request.session.id },
        include: { academicYear: true, term: true },
      });
      if (session.status === "CANCELLED") {
        throw new ValidationError("Cancelled sessions cannot be rescheduled");
      }
      const proposedDateIso = dbDateToIsoDate(request.proposedDate);
      await validateProposedSlot(
        session,
        proposedDateIso,
        request.proposedStartTime,
        request.proposedEndTime,
      );
      const beforeData =
        parseSnapshot(request.originalSessionSnapshot) ?? toSessionSnapshot(session);
      await tx.session.update({
        where: { id: session.id },
        data: {
          date: isoDateToDbDate(proposedDateIso),
          startTime: request.proposedStartTime,
          endTime: request.proposedEndTime,
        },
      });
      await tx.sessionHistory.create({
        data: {
          sessionId: session.id,
          changeType: "RESCHEDULED",
          beforeData: beforeData as unknown as Prisma.InputJsonValue,
          afterData: {
            ...beforeData,
            date: proposedDateIso,
            startTime: request.proposedStartTime,
            endTime: request.proposedEndTime,
          } as unknown as Prisma.InputJsonValue,
          actorUserId: actor.id,
        },
      });
    }

    await tx.sessionChangeRequest.update({
      where: { id: requestId },
      data: {
        status: "APPROVED",
        reviewedByUserId: actor.id,
        reviewedAt: now,
        adminNote,
      },
    });
    return { id: requestId, status: "APPROVED" as const, removedAssignments };
  });
}

export async function updateRiskFlagStatus(
  actor: Actor,
  input: unknown,
): Promise<{ id: string; status: "REVIEWED" | "RESOLVED" }> {
  requireAdmin(actor);
  const parsed = updateRiskFlagSchema.safeParse(input);
  if (!parsed.success) {
    throw new ValidationError("Invalid flag update", zodFieldErrors(parsed.error));
  }
  const flag = await prisma.sessionChangeRiskFlag.findUnique({
    where: { id: parsed.data.flagId },
  });
  if (!flag) {
    throw new NotFoundError("Risk flag not found");
  }
  const updated = await prisma.sessionChangeRiskFlag.update({
    where: { id: flag.id },
    data: {
      status: parsed.data.status,
      reviewedByUserId: actor.id,
      reviewedAt: new Date(),
    },
  });
  return { id: updated.id, status: parsed.data.status };
}

export async function getSessionChangeHistory(
  actor: Actor,
  sessionId: string,
): Promise<SessionHistoryView[]> {
  requireAdmin(actor);
  const session = await prisma.session.findUnique({ where: { id: sessionId } });
  if (!session) {
    throw new NotFoundError("Session not found");
  }
  const entries = await prisma.sessionHistory.findMany({
    where: { sessionId },
    include: { actor: { select: { displayName: true } } },
    orderBy: { createdAt: "desc" },
  });
  return entries.map((entry) => ({
    id: entry.id,
    changeType: entry.changeType,
    beforeData: entry.beforeData,
    afterData: entry.afterData,
    actorName: entry.actor.displayName,
    createdAt: entry.createdAt,
  }));
}

export function isTutorUpcoming(sessionDate: string): boolean {
  return sessionDate >= todayIsoDateInBusinessTimezone();
}
