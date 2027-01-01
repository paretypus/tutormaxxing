import { prisma } from "@/src/shared/database/prisma";
import {
  ConflictError,
  ForbiddenError,
  NotFoundError,
  ValidationError,
} from "@/src/shared/errors/app-error";
import { zodFieldErrors } from "@/src/shared/validation/zod";
import {
  addMonthsToMonthString,
  currentMonthInBusinessTimezone,
  dbDateToIsoDate,
  isoDateToDbDate,
  isValidMonthString,
  monthDateRange,
} from "@/src/shared/time/calendar";
import { hasRole, type Actor } from "@/src/modules/identity";
import { listAcademicYears, type AcademicYearStatus } from "@/src/modules/academic-years";
import { evaluateTutorCommitment, type CommitmentSummary } from "../domain/commitment";
import { requestAvailabilityChangeSchema, saveAvailabilitySchema } from "../validation/schemas";

export type AvailabilitySubmissionStatus = "DRAFT" | "SUBMITTED" | "NONE";

export interface AvailabilityYearOption {
  id: string;
  name: string;
  status: AcademicYearStatus;
  startDate: string;
  endDate: string;
}

export interface AvailabilityDaySessionView {
  id: string;
  startTime: string;
  endTime: string;
  capacity: number;
  termName: string | null;
  className: string;
}

export interface AvailabilityDayView {
  date: string;
  sessions: AvailabilityDaySessionView[];
  selected: boolean;
  pendingRequest: { requestedAvailability: boolean } | null;
  assignedSessionCount: number;
}

export interface AvailabilitySubmissionSummary {
  id: string;
  status: "DRAFT" | "SUBMITTED";
  submittedAt: Date | null;
  selectedCount: number;
}

export interface TutorAvailabilityCalendar {
  year: { id: string; name: string; status: AcademicYearStatus };
  month: string;
  monthsWithSessions: string[];
  days: AvailabilityDayView[];
  submission: AvailabilitySubmissionSummary | null;
  minimumSessions: number;
  assignedSessionsInMonth: number;
  commitment: CommitmentSummary;
  canEdit: boolean;
  canRequestChange: boolean;
}

export interface AvailabilityChangeRequestView {
  id: string;
  academicYearId: string;
  date: string;
  requestedAvailability: boolean;
  leadAgreementConfirmed: boolean;
  commitmentWarningTriggered: boolean;
  reason: string;
  status: "PENDING";
  createdAt: Date;
}

export interface PendingChangeRequestView {
  id: string;
  sessionId: string | null;
  academicYearId: string | null;
  date: string;
  startTime: string | null;
  endTime: string | null;
  academicYearName: string;
  tutorName: string;
  tutorEmail: string;
  requestedAvailability: boolean;
  reason: string;
  createdAt: Date;
}

export interface AdminAvailabilityRow {
  tutorProfileId: string;
  displayName: string;
  email: string;
  submissionStatus: AvailabilitySubmissionStatus;
  submittedAt: Date | null;
  selectedCount: number;
  selectedDates: string[];
  commitment: CommitmentSummary;
  isOutstanding: boolean;
}

export interface AdminAvailabilityDateSummary {
  date: string;
  sessionCount: number;
  submittedAvailableCount: number;
}

export interface AdminAvailabilityOverview {
  year: { id: string; name: string; status: AcademicYearStatus };
  month: string;
  monthsWithSessions: string[];
  minimumSessions: number;
  dates: string[];
  dateSummaries: AdminAvailabilityDateSummary[];
  rows: AdminAvailabilityRow[];
  summary: {
    totalTutors: number;
    submittedCount: number;
    outstandingCount: number;
    belowMinimumCount: number;
  };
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

async function getMonthsWithSessions(academicYearId: string): Promise<string[]> {
  const rows = await prisma.session.findMany({
    where: { academicYearId },
    select: { date: true },
  });
  return Array.from(new Set(rows.map((row) => dbDateToIsoDate(row.date).slice(0, 7)))).sort();
}

function selectMonth(requestedMonth: string | undefined, monthsWithSessions: string[]): string {
  if (requestedMonth && isValidMonthString(requestedMonth)) {
    return requestedMonth;
  }
  const preferredMonth = addMonthsToMonthString(currentMonthInBusinessTimezone(), 1);
  if (monthsWithSessions.includes(preferredMonth)) {
    return preferredMonth;
  }
  return monthsWithSessions[0] ?? preferredMonth;
}

async function requireActiveMembership(tutorProfileId: string, academicYearId: string) {
  const membership = await prisma.tutorYearMembership.findUnique({
    where: {
      academicYearId_tutorProfileId: { academicYearId, tutorProfileId },
    },
  });
  if (!membership || membership.status !== "ACTIVE") {
    throw new ForbiddenError("You are not an active tutor for this academic year");
  }
  return membership;
}

export async function listTutorAvailabilityYears(actor: Actor): Promise<AvailabilityYearOption[]> {
  const profile = await requireTutorProfile(actor);
  const memberships = await prisma.tutorYearMembership.findMany({
    where: { tutorProfileId: profile.id, status: "ACTIVE" },
    include: { academicYear: true },
    orderBy: { academicYear: { startDate: "desc" } },
  });

  return memberships.map(({ academicYear }) => ({
    id: academicYear.id,
    name: academicYear.name,
    status: academicYear.status as AcademicYearStatus,
    startDate: dbDateToIsoDate(academicYear.startDate),
    endDate: dbDateToIsoDate(academicYear.endDate),
  }));
}

async function loadTutorAvailabilityCalendar(
  tutorProfileId: string,
  tutorUserId: string,
  yearId: string,
  monthParam?: string,
): Promise<TutorAvailabilityCalendar> {
  const year = await prisma.academicYear.findUnique({
    where: { id: yearId },
    include: { settings: true },
  });
  if (!year) {
    throw new NotFoundError("Academic year not found");
  }

  const monthsWithSessions = await getMonthsWithSessions(year.id);
  const month = selectMonth(monthParam, monthsWithSessions);
  const range = monthDateRange(month);

  const sessions = await prisma.session.findMany({
    where: {
      academicYearId: year.id,
      date: {
        gte: isoDateToDbDate(range.startDate),
        lte: isoDateToDbDate(range.endDate),
      },
    },
    include: { term: { select: { name: true } }, academicClass: { select: { name: true } } },
    orderBy: [{ date: "asc" }, { startTime: "asc" }],
  });

  const submission = await prisma.tutorAvailabilitySubmission.findUnique({
    where: {
      academicYearId_tutorProfileId_month: {
        academicYearId: year.id,
        tutorProfileId,
        month,
      },
    },
    include: { availabilities: true },
  });

  const pendingRequests = await prisma.sessionChangeRequest.findMany({
    where: {
      requestedByUserId: tutorUserId,
      type: "AVAILABILITY_CHANGE",
      status: "PENDING",
      academicYearId: year.id,
      availabilityDate: {
        gte: isoDateToDbDate(range.startDate),
        lte: isoDateToDbDate(range.endDate),
      },
    },
  });

  const assignedAssignments = await prisma.sessionAssignment.findMany({
    where: {
      tutorProfileId,
      status: "CONFIRMED",
      session: {
        academicYearId: year.id,
        status: { not: "CANCELLED" },
        date: {
          gte: isoDateToDbDate(range.startDate),
          lte: isoDateToDbDate(range.endDate),
        },
      },
    },
    select: { sessionId: true, session: { select: { date: true } } },
  });
  const assignedSessionsByDate = new Map<string, Set<string>>();
  for (const assignment of assignedAssignments) {
    const dateIso = dbDateToIsoDate(assignment.session.date);
    const set = assignedSessionsByDate.get(dateIso) ?? new Set<string>();
    set.add(assignment.sessionId);
    assignedSessionsByDate.set(dateIso, set);
  }
  const assignedSessionsInMonth = new Set(
    assignedAssignments.map((assignment) => assignment.sessionId),
  ).size;

  const selectedDates = new Set(
    (submission?.availabilities ?? [])
      .filter((availability) => availability.available)
      .map((availability) => dbDateToIsoDate(availability.date)),
  );
  const pendingByDate = new Map(
    pendingRequests
      .filter((request) => request.availabilityDate)
      .map((request) => [
        dbDateToIsoDate(request.availabilityDate as Date),
        { requestedAvailability: Boolean(request.requestedAvailability) },
      ]),
  );

  const daysByDate = new Map<string, AvailabilityDaySessionView[]>();
  for (const session of sessions) {
    const date = dbDateToIsoDate(session.date);
    const list = daysByDate.get(date) ?? [];
    list.push({
      id: session.id,
      startTime: session.startTime,
      endTime: session.endTime,
      capacity: session.capacity,
      termName: session.term?.name ?? null,
      className: session.academicClass.name,
    });
    daysByDate.set(date, list);
  }

  const minimumSessions = year.settings?.tutorMinSessionsPerMonth ?? 2;
  const selectedCount = selectedDates.size;
  const commitment = evaluateTutorCommitment(selectedCount, minimumSessions);
  const status = year.status as AcademicYearStatus;

  return {
    year: { id: year.id, name: year.name, status },
    month,
    monthsWithSessions,
    days: Array.from(daysByDate.entries()).map(([date, daySessions]) => ({
      date,
      sessions: daySessions,
      selected: selectedDates.has(date),
      pendingRequest: pendingByDate.get(date) ?? null,
      assignedSessionCount: assignedSessionsByDate.get(date)?.size ?? 0,
    })),
    submission: submission
      ? {
          id: submission.id,
          status: submission.status as "DRAFT" | "SUBMITTED",
          submittedAt: submission.submittedAt,
          selectedCount,
        }
      : null,
    minimumSessions,
    assignedSessionsInMonth,
    commitment,
    canEdit: status === "ACTIVE" && (!submission || submission.status === "DRAFT"),
    canRequestChange: status === "ACTIVE" && submission?.status === "SUBMITTED",
  };
}

export async function getTutorAvailabilityCalendar(
  actor: Actor,
  params: { academicYearId?: string; month?: string } = {},
): Promise<TutorAvailabilityCalendar> {
  const profile = await requireTutorProfile(actor);
  const years = await listTutorAvailabilityYears(actor);

  if (years.length === 0) {
    throw new ForbiddenError("You are not an active tutor for any academic year");
  }

  const yearOption = params.academicYearId
    ? years.find((year) => year.id === params.academicYearId)
    : years[0];

  if (!yearOption) {
    throw new ForbiddenError("You are not an active tutor for this academic year");
  }

  return loadTutorAvailabilityCalendar(profile.id, actor.id, yearOption.id, params.month);
}

export async function getAdminTutorAvailabilityCalendar(
  actor: Actor,
  tutorProfileId: string,
  params: { academicYearId?: string; month?: string } = {},
): Promise<TutorAvailabilityCalendar | null> {
  requireAdmin(actor);

  const profile = await prisma.tutorProfile.findUnique({
    where: { id: tutorProfileId },
    include: {
      memberships: {
        where: { status: "ACTIVE" },
        include: { academicYear: { select: { id: true, startDate: true } } },
        orderBy: { academicYear: { startDate: "desc" } },
      },
    },
  });
  if (!profile) {
    throw new NotFoundError("Tutor not found");
  }
  if (profile.memberships.length === 0) {
    return null;
  }

  const membership = params.academicYearId
    ? profile.memberships.find((item) => item.academicYearId === params.academicYearId)
    : profile.memberships[0];
  if (!membership) {
    throw new NotFoundError("Tutor is not an active member of this academic year");
  }

  return loadTutorAvailabilityCalendar(
    profile.id,
    profile.userId,
    membership.academicYearId,
    params.month,
  );
}

export async function saveTutorAvailability(
  actor: Actor,
  input: unknown,
): Promise<AvailabilitySubmissionSummary> {
  const profile = await requireTutorProfile(actor);
  const parsed = saveAvailabilitySchema.safeParse(input);
  if (!parsed.success) {
    throw new ValidationError("Invalid availability selection", zodFieldErrors(parsed.error));
  }

  const { academicYearId, month, intent, dates } = parsed.data;
  const year = await prisma.academicYear.findUnique({ where: { id: academicYearId } });
  if (!year) {
    throw new NotFoundError("Academic year not found");
  }

  await requireActiveMembership(profile.id, academicYearId);

  if (year.status !== "ACTIVE") {
    throw new ForbiddenError("Availability can only be changed for an active academic year");
  }

  if (dates.length > 0) {
    const range = monthDateRange(month);
    const outsideMonth = dates.some((date) => date < range.startDate || date > range.endDate);
    if (outsideMonth) {
      const message = "Selected dates must belong to the chosen month and academic year";
      throw new ValidationError(message, { dates: [message] });
    }

    const matchingSessions = await prisma.session.findMany({
      where: {
        academicYearId,
        date: { in: dates.map(isoDateToDbDate) },
      },
      select: { date: true },
    });
    const datesWithSessions = new Set(matchingSessions.map((row) => dbDateToIsoDate(row.date)));
    if (dates.some((date) => !datesWithSessions.has(date))) {
      const message = "Selected dates must have configured sessions in the chosen month";
      throw new ValidationError(message, { dates: [message] });
    }
  }

  const existing = await prisma.tutorAvailabilitySubmission.findUnique({
    where: {
      academicYearId_tutorProfileId_month: {
        academicYearId,
        tutorProfileId: profile.id,
        month,
      },
    },
  });

  if (existing?.status === "SUBMITTED") {
    throw new ConflictError(
      "Availability for this month has already been submitted. Submit a change request to make changes.",
    );
  }

  const nextStatus = intent === "submit" ? "SUBMITTED" : "DRAFT";
  const now = new Date();

  const submission = await prisma.$transaction(async (tx) => {
    const saved = await tx.tutorAvailabilitySubmission.upsert({
      where: {
        academicYearId_tutorProfileId_month: {
          academicYearId,
          tutorProfileId: profile.id,
          month,
        },
      },
      create: {
        academicYearId,
        tutorProfileId: profile.id,
        month,
        status: nextStatus,
        submittedAt: intent === "submit" ? now : null,
      },
      update: {
        status: nextStatus,
        submittedAt: intent === "submit" ? now : null,
      },
    });

    await tx.tutorAvailability.deleteMany({ where: { submissionId: saved.id } });
    if (dates.length > 0) {
      await tx.tutorAvailability.createMany({
        data: dates.map((date) => ({ submissionId: saved.id, date: isoDateToDbDate(date) })),
      });
    }
    return saved;
  });

  return {
    id: submission.id,
    status: nextStatus,
    submittedAt: submission.submittedAt,
    selectedCount: dates.length,
  };
}

export async function requestAvailabilityChange(
  actor: Actor,
  input: unknown,
): Promise<AvailabilityChangeRequestView> {
  const profile = await requireTutorProfile(actor);
  const parsed = requestAvailabilityChangeSchema.safeParse(input);
  if (!parsed.success) {
    throw new ValidationError("Invalid change request", zodFieldErrors(parsed.error));
  }

  const { academicYearId, date, requestedAvailability, reason, leadAgreementConfirmed } =
    parsed.data;
  const year = await prisma.academicYear.findUnique({
    where: { id: academicYearId },
    include: { settings: true },
  });
  if (!year) {
    throw new NotFoundError("Academic year not found");
  }

  await requireActiveMembership(profile.id, academicYearId);
  if (year.status !== "ACTIVE") {
    throw new ForbiddenError("Historical academic years are read-only");
  }

  const dateDb = isoDateToDbDate(date);
  if (date < dbDateToIsoDate(year.startDate) || date > dbDateToIsoDate(year.endDate)) {
    const message = "Select a date within the academic year";
    throw new ValidationError(message, { date: [message] });
  }

  const sessionsOnDate = await prisma.session.count({
    where: { academicYearId, date: dateDb },
  });
  if (sessionsOnDate === 0) {
    const message = "Select a date with configured sessions";
    throw new ValidationError(message, { date: [message] });
  }

  const month = date.slice(0, 7);
  const submission = await prisma.tutorAvailabilitySubmission.findUnique({
    where: {
      academicYearId_tutorProfileId_month: {
        academicYearId,
        tutorProfileId: profile.id,
        month,
      },
    },
    include: { availabilities: true },
  });

  if (!submission || submission.status !== "SUBMITTED") {
    throw new ValidationError("Submit your availability for this month before requesting a change");
  }

  const currentlyAvailable = submission.availabilities.some(
    (availability) => availability.available && dbDateToIsoDate(availability.date) === date,
  );
  if (currentlyAvailable === requestedAvailability) {
    const message = requestedAvailability
      ? "You are already marked available for this date"
      : "You are already marked unavailable for this date";
    throw new ValidationError(message, { date: [message] });
  }

  const existingPending = await prisma.sessionChangeRequest.findFirst({
    where: {
      requestedByUserId: actor.id,
      type: "AVAILABILITY_CHANGE",
      status: "PENDING",
      availabilityDate: dateDb,
    },
  });
  if (existingPending) {
    throw new ConflictError("You already have a pending change request for this date", {
      date: ["You already have a pending change request for this date"],
    });
  }

  let commitmentWarningTriggered = false;
  if (!requestedAvailability) {
    const remainingAvailableDays = submission.availabilities.filter(
      (availability) => availability.available && dbDateToIsoDate(availability.date) !== date,
    ).length;
    const minimumSessions = year.settings?.tutorMinSessionsPerMonth ?? 2;
    commitmentWarningTriggered = minimumSessions > 0 && remainingAvailableDays < minimumSessions;
  }

  const request = await prisma.sessionChangeRequest.create({
    data: {
      sessionId: null,
      academicYearId,
      availabilityDate: dateDb,
      requestedByUserId: actor.id,
      type: "AVAILABILITY_CHANGE",
      status: "PENDING",
      requestedAvailability,
      leadAgreementConfirmed: requestedAvailability ? false : leadAgreementConfirmed,
      commitmentWarningTriggered,
      reason,
    },
  });

  return {
    id: request.id,
    academicYearId,
    date,
    requestedAvailability: Boolean(request.requestedAvailability),
    leadAgreementConfirmed: request.leadAgreementConfirmed,
    commitmentWarningTriggered: request.commitmentWarningTriggered,
    reason: request.reason,
    status: "PENDING",
    createdAt: request.createdAt,
  };
}

export async function listPendingAvailabilityChangeRequests(
  actor: Actor,
): Promise<PendingChangeRequestView[]> {
  requireAdmin(actor);

  const requests = await prisma.sessionChangeRequest.findMany({
    where: { type: "AVAILABILITY_CHANGE", status: "PENDING" },
    include: {
      academicYear: { select: { name: true } },
      session: {
        select: {
          date: true,
          startTime: true,
          endTime: true,
          academicYear: { select: { name: true } },
        },
      },
      requestedBy: { select: { displayName: true, email: true } },
    },
    orderBy: { createdAt: "asc" },
  });

  return requests.map((request) => {
    const session = request.session;
    const availabilityDate = request.availabilityDate
      ? dbDateToIsoDate(request.availabilityDate)
      : null;
    const sessionDate = session ? dbDateToIsoDate(session.date) : null;
    return {
      id: request.id,
      sessionId: request.sessionId,
      academicYearId: request.academicYearId,
      date: availabilityDate ?? sessionDate ?? "",
      startTime: session?.startTime ?? null,
      endTime: session?.endTime ?? null,
      academicYearName: request.academicYear?.name ?? session?.academicYear.name ?? "",
      tutorName: request.requestedBy.displayName,
      tutorEmail: request.requestedBy.email,
      requestedAvailability: Boolean(request.requestedAvailability),
      reason: request.reason,
      createdAt: request.createdAt,
    };
  });
}

export async function getAdminAvailabilityOverview(
  actor: Actor,
  params: { academicYearId?: string; month?: string } = {},
): Promise<AdminAvailabilityOverview | null> {
  requireAdmin(actor);

  const years = await listAcademicYears(actor);
  if (years.length === 0) {
    return null;
  }

  const year = params.academicYearId
    ? years.find((candidate) => candidate.id === params.academicYearId)
    : years[0];
  if (!year) {
    throw new NotFoundError("Academic year not found");
  }

  const monthsWithSessions = await getMonthsWithSessions(year.id);
  const month = selectMonth(params.month, monthsWithSessions);
  const minimumSessions = year.settings.tutorMinSessionsPerMonth;

  const range = monthDateRange(month);
  const [profiles, sessions] = await Promise.all([
    prisma.tutorProfile.findMany({
      where: {
        memberships: { some: { academicYearId: year.id, status: "ACTIVE" } },
      },
      include: {
        user: { select: { displayName: true, email: true } },
        tutorAvailabilitySubmissions: {
          where: { academicYearId: year.id, month },
          include: {
            availabilities: { where: { available: true }, select: { date: true } },
          },
        },
      },
      orderBy: { user: { displayName: "asc" } },
    }),
    prisma.session.findMany({
      where: {
        academicYearId: year.id,
        date: {
          gte: isoDateToDbDate(range.startDate),
          lte: isoDateToDbDate(range.endDate),
        },
      },
      select: { date: true },
    }),
  ]);

  const sessionCountByDate = new Map<string, number>();
  for (const session of sessions) {
    const date = dbDateToIsoDate(session.date);
    sessionCountByDate.set(date, (sessionCountByDate.get(date) ?? 0) + 1);
  }
  const dates = Array.from(sessionCountByDate.keys()).sort();

  const rows: AdminAvailabilityRow[] = profiles.map((profile) => {
    const submission = profile.tutorAvailabilitySubmissions[0];
    const status: AvailabilitySubmissionStatus = submission
      ? (submission.status as "DRAFT" | "SUBMITTED")
      : "NONE";
    const selectedDates = (submission?.availabilities ?? [])
      .map((availability) => dbDateToIsoDate(availability.date))
      .sort();
    const selectedCount = selectedDates.length;
    const committedDays = status === "SUBMITTED" ? selectedCount : 0;
    return {
      tutorProfileId: profile.id,
      displayName: profile.user.displayName,
      email: profile.user.email,
      submissionStatus: status,
      submittedAt: submission?.submittedAt ?? null,
      selectedCount,
      selectedDates,
      commitment: evaluateTutorCommitment(committedDays, minimumSessions),
      isOutstanding: status !== "SUBMITTED",
    };
  });

  const dateSummaries: AdminAvailabilityDateSummary[] = dates.map((date) => ({
    date,
    sessionCount: sessionCountByDate.get(date) ?? 0,
    submittedAvailableCount: rows.filter(
      (row) => row.submissionStatus === "SUBMITTED" && row.selectedDates.includes(date),
    ).length,
  }));

  return {
    year: { id: year.id, name: year.name, status: year.status },
    month,
    monthsWithSessions,
    minimumSessions,
    dates,
    dateSummaries,
    rows,
    summary: {
      totalTutors: rows.length,
      submittedCount: rows.filter((row) => row.submissionStatus === "SUBMITTED").length,
      outstandingCount: rows.filter((row) => row.isOutstanding).length,
      belowMinimumCount: rows.filter((row) => !row.commitment.met).length,
    },
  };
}
