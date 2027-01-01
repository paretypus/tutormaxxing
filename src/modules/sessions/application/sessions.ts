import type { Prisma, PrismaClient } from "@prisma/client";
import { prisma } from "@/src/shared/database/prisma";
import { ForbiddenError, NotFoundError, ValidationError } from "@/src/shared/errors/app-error";
import { zodFieldErrors } from "@/src/shared/validation/zod";
import {
  dbDateToIsoDate,
  enumerateIsoDates,
  isoDateToDbDate,
  weekdayIndexForIsoDate,
} from "@/src/shared/time/calendar";
import {
  buildYearAccessWhere,
  getUserYearParticipation,
} from "@/src/modules/academic-years/application/access";
import { canAccessAcademicYear } from "@/src/modules/academic-years/domain/policies";
import type { AcademicYearStatus } from "@/src/modules/academic-years/domain/status";
import { hasRole, type Actor } from "@/src/modules/identity";
import type { SessionStatus } from "../domain/status";
import {
  createSessionSchema,
  createSessionsBulkSchema,
  parseSessionFilters,
  updateSessionSchema,
} from "../validation/schemas";

export interface SessionView {
  id: string;
  academicYearId: string;
  academicYearName: string;
  academicYearStatus: AcademicYearStatus;
  classId: string;
  className: string;
  termId: string | null;
  termName: string | null;
  date: string;
  startTime: string;
  endTime: string;
  timezone: string;
  capacity: number;
  status: SessionStatus;
  createdAt: Date;
  updatedAt: Date;
}

const sessionInclude = {
  academicYear: { select: { name: true, status: true } },
  academicClass: { select: { name: true } },
  term: { select: { name: true } },
} as const;

type SessionRecord = Prisma.SessionGetPayload<{ include: typeof sessionInclude }>;

function toSessionView(session: SessionRecord): SessionView {
  return {
    id: session.id,
    academicYearId: session.academicYearId,
    academicYearName: session.academicYear.name,
    academicYearStatus: session.academicYear.status as AcademicYearStatus,
    classId: session.classId,
    className: session.academicClass.name,
    termId: session.termId,
    termName: session.term?.name ?? null,
    date: dbDateToIsoDate(session.date),
    startTime: session.startTime,
    endTime: session.endTime,
    timezone: session.timezone,
    capacity: session.capacity,
    status: session.status as SessionStatus,
    createdAt: session.createdAt,
    updatedAt: session.updatedAt,
  };
}

type ScheduleDb = Pick<PrismaClient, "academicYear" | "academicTerm" | "academicClass">;

interface ScheduleInput {
  academicYearId: string;
  classId: string;
  termId: string | null;
  date: string;
}

async function validateSchedule(
  db: ScheduleDb,
  input: ScheduleInput,
): Promise<{ timezone: string; capacity: number }> {
  const year = await db.academicYear.findUnique({
    where: { id: input.academicYearId },
    include: { settings: true },
  });

  if (!year) {
    throw new NotFoundError("Academic year not found");
  }

  const yearStart = dbDateToIsoDate(year.startDate);
  const yearEnd = dbDateToIsoDate(year.endDate);

  if (input.date < yearStart || input.date > yearEnd) {
    throw new ValidationError(
      "Session date must be within the academic year's start and end dates",
      {
        date: ["Session date must be within the academic year's start and end dates"],
      },
    );
  }

  const academicClass = await db.academicClass.findUnique({ where: { id: input.classId } });
  if (!academicClass || academicClass.academicYearId !== year.id) {
    throw new ValidationError("Selected class does not belong to this academic year", {
      classId: ["Selected class does not belong to this academic year"],
    });
  }

  if (input.termId) {
    const term = await db.academicTerm.findUnique({ where: { id: input.termId } });
    if (!term || term.academicYearId !== year.id) {
      throw new ValidationError("Selected term does not belong to this academic year", {
        termId: ["Selected term does not belong to this academic year"],
      });
    }
    const termStart = dbDateToIsoDate(term.startDate);
    const termEnd = dbDateToIsoDate(term.endDate);
    if (input.date < termStart || input.date > termEnd) {
      throw new ValidationError("Session date must be within the selected term", {
        date: ["Session date must be within the selected term"],
      });
    }
  }

  return {
    timezone: year.timezone,
    capacity: year.settings?.sessionDefaultCapacity ?? 7,
  };
}

export async function createSession(actor: Actor, input: unknown): Promise<SessionView> {
  if (!hasRole(actor, "ADMIN")) {
    throw new ForbiddenError();
  }

  const parsed = createSessionSchema.safeParse(input);
  if (!parsed.success) {
    throw new ValidationError("Invalid session details", zodFieldErrors(parsed.error));
  }

  const { academicYearId, classId, termId, date, startTime, endTime, capacity, status } =
    parsed.data;

  const session = await prisma.$transaction(async (tx) => {
    const { timezone, capacity: defaultCapacity } = await validateSchedule(tx, {
      academicYearId,
      classId,
      termId,
      date,
    });

    return tx.session.create({
      data: {
        academicYearId,
        classId,
        termId,
        date: isoDateToDbDate(date),
        startTime,
        endTime,
        timezone,
        capacity: capacity ?? defaultCapacity,
        status,
      },
      include: sessionInclude,
    });
  });

  return toSessionView(session);
}

export async function updateSession(actor: Actor, input: unknown): Promise<SessionView> {
  if (!hasRole(actor, "ADMIN")) {
    throw new ForbiddenError();
  }

  const parsed = updateSessionSchema.safeParse(input);
  if (!parsed.success) {
    throw new ValidationError("Invalid session details", zodFieldErrors(parsed.error));
  }

  const { sessionId, classId, termId, date, startTime, endTime, capacity, status } = parsed.data;

  const session = await prisma.$transaction(async (tx) => {
    const existing = await tx.session.findUnique({ where: { id: sessionId } });
    if (!existing) {
      throw new NotFoundError("Session not found");
    }

    await validateSchedule(tx, {
      academicYearId: existing.academicYearId,
      classId,
      termId,
      date,
    });

    if (classId !== existing.classId) {
      const pairingCount = await tx.sessionAssignment.count({
        where: { sessionId, status: { in: ["DRAFT", "CONFIRMED"] } },
      });
      if (pairingCount > 0) {
        throw new ValidationError("Remove pairings before changing the class", {
          classId: ["Remove pairings before changing the class"],
        });
      }
    }

    return tx.session.update({
      where: { id: sessionId },
      data: {
        classId,
        termId,
        date: isoDateToDbDate(date),
        startTime,
        endTime,
        capacity,
        status,
      },
      include: sessionInclude,
    });
  });

  return toSessionView(session);
}

export async function getSession(actor: Actor, sessionId: string): Promise<SessionView> {
  const session = await prisma.session.findUnique({
    where: { id: sessionId },
    include: sessionInclude,
  });

  if (!session) {
    throw new NotFoundError("Session not found");
  }

  if (!hasRole(actor, "ADMIN")) {
    const participation = await getUserYearParticipation(actor.id, session.academicYearId);
    if (!canAccessAcademicYear(actor, participation)) {
      throw new ForbiddenError("You do not have access to this session");
    }
  }

  return toSessionView(session);
}

export async function listSessions(
  actor: Actor,
  rawFilters: Record<string, string | string[] | undefined> = {},
): Promise<SessionView[]> {
  const filters = parseSessionFilters(rawFilters);

  const where: Prisma.SessionWhereInput = {};

  if (filters.academicYearId) {
    where.academicYearId = filters.academicYearId;
  }
  if (filters.classId) {
    where.classId = filters.classId;
  }
  if (filters.status) {
    where.status = filters.status;
  }
  if (filters.fromDate || filters.toDate) {
    where.date = {
      ...(filters.fromDate ? { gte: isoDateToDbDate(filters.fromDate) } : {}),
      ...(filters.toDate ? { lte: isoDateToDbDate(filters.toDate) } : {}),
    };
  }

  if (!hasRole(actor, "ADMIN")) {
    const accessWhere = buildYearAccessWhere(actor);
    if (!accessWhere) {
      return [];
    }
    where.academicYear = accessWhere;
  }

  const sessions = await prisma.session.findMany({
    where,
    include: sessionInclude,
    orderBy: [{ date: "asc" }, { startTime: "asc" }],
  });

  return sessions.map(toSessionView);
}

export interface BulkCreateSessionsResult {
  createdCount: number;
  sessionIds: string[];
}

const MAX_BULK_SESSIONS = 200;

export async function createSessionsBulk(
  actor: Actor,
  input: unknown,
): Promise<BulkCreateSessionsResult> {
  if (!hasRole(actor, "ADMIN")) {
    throw new ForbiddenError();
  }

  const parsed = createSessionsBulkSchema.safeParse(input);
  if (!parsed.success) {
    throw new ValidationError("Invalid bulk session details", zodFieldErrors(parsed.error));
  }

  const {
    academicYearId,
    classId,
    termId,
    startDate,
    endDate,
    weekdays,
    timeSlots,
    capacity,
    status,
  } = parsed.data;

  const year = await prisma.academicYear.findUnique({
    where: { id: academicYearId },
    include: { settings: true },
  });
  if (!year) {
    throw new NotFoundError("Academic year not found");
  }

  const yearStart = dbDateToIsoDate(year.startDate);
  const yearEnd = dbDateToIsoDate(year.endDate);
  if (startDate < yearStart || endDate > yearEnd) {
    throw new ValidationError("Date range must be within the academic year's start and end dates", {
      startDate: ["Date range must be within the academic year's start and end dates"],
      endDate: ["Date range must be within the academic year's start and end dates"],
    });
  }

  const dates = enumerateIsoDates(startDate, endDate).filter((date) =>
    weekdays.includes(weekdayIndexForIsoDate(date)),
  );
  if (dates.length === 0) {
    throw new ValidationError("No dates in this range match the selected weekdays", {
      weekdays: ["No dates in this range match the selected weekdays"],
    });
  }

  const academicClass = await prisma.academicClass.findUnique({ where: { id: classId } });
  if (!academicClass || academicClass.academicYearId !== year.id) {
    throw new ValidationError("Selected class does not belong to this academic year", {
      classId: ["Selected class does not belong to this academic year"],
    });
  }

  if (termId) {
    const term = await prisma.academicTerm.findUnique({ where: { id: termId } });
    if (!term || term.academicYearId !== year.id) {
      throw new ValidationError("Selected term does not belong to this academic year", {
        termId: ["Selected term does not belong to this academic year"],
      });
    }
    const termStart = dbDateToIsoDate(term.startDate);
    const termEnd = dbDateToIsoDate(term.endDate);
    if (dates.some((date) => date < termStart || date > termEnd)) {
      throw new ValidationError("All generated session dates must be within the selected term", {
        startDate: ["All generated session dates must be within the selected term"],
        endDate: ["All generated session dates must be within the selected term"],
      });
    }
  }

  const sessionCount = dates.length * timeSlots.length;
  if (sessionCount > MAX_BULK_SESSIONS) {
    const message = `A single bulk creation is limited to ${MAX_BULK_SESSIONS} sessions`;
    throw new ValidationError(message, { endDate: [message] });
  }

  const resolvedCapacity = capacity ?? year.settings?.sessionDefaultCapacity ?? 7;

  const sessionIds = await prisma.$transaction(async (tx) => {
    const ids: string[] = [];
    for (const date of dates) {
      for (const slot of timeSlots) {
        const session = await tx.session.create({
          data: {
            academicYearId,
            classId,
            termId,
            date: isoDateToDbDate(date),
            startTime: slot.startTime,
            endTime: slot.endTime,
            timezone: year.timezone,
            capacity: resolvedCapacity,
            status,
          },
          select: { id: true },
        });
        ids.push(session.id);
      }
    }
    return ids;
  });

  return { createdCount: sessionIds.length, sessionIds };
}
