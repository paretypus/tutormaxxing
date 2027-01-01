import { Prisma } from "@prisma/client";
import { prisma } from "@/src/shared/database/prisma";
import {
  ConflictError,
  ForbiddenError,
  NotFoundError,
  ValidationError,
} from "@/src/shared/errors/app-error";
import { dbDateToIsoDate, isoDateToDbDate } from "@/src/shared/time/calendar";
import { zodFieldErrors } from "@/src/shared/validation/zod";
import { hasRole, type Actor } from "@/src/modules/identity";
import { buildYearAccessWhere, getUserYearParticipation } from "./access";
import { canAccessAcademicYear } from "../domain/policies";
import { DEFAULT_YEAR_SETTINGS, type AcademicYearStatus } from "../domain/status";
import {
  createAcademicYearSchema,
  updateAcademicYearSchema,
  type YearSettings,
} from "../validation/schemas";

export interface AcademicYearCounts {
  terms: number;
  sessions: number;
  tutorMemberships: number;
  enrolments: number;
}

export interface AcademicYearView {
  id: string;
  name: string;
  startDate: string;
  endDate: string;
  timezone: string;
  status: AcademicYearStatus;
  settings: YearSettings;
  counts: AcademicYearCounts;
  createdAt: Date;
  updatedAt: Date;
}

type YearRecord = Prisma.AcademicYearGetPayload<{
  include: {
    settings: true;
    _count: {
      select: { terms: true; sessions: true; tutorMemberships: true; enrolments: true };
    };
  };
}>;

export const yearInclude = {
  settings: true,
  _count: {
    select: { terms: true, sessions: true, tutorMemberships: true, enrolments: true },
  },
} as const;

export function toAcademicYearView(year: YearRecord): AcademicYearView {
  return {
    id: year.id,
    name: year.name,
    startDate: dbDateToIsoDate(year.startDate),
    endDate: dbDateToIsoDate(year.endDate),
    timezone: year.timezone,
    status: year.status as AcademicYearStatus,
    settings: year.settings
      ? {
          sessionDefaultCapacity: year.settings.sessionDefaultCapacity,
          tutorMinSessionsPerMonth: year.settings.tutorMinSessionsPerMonth,
          studentMinSessions: year.settings.studentMinSessions,
          attendanceRequiredPercentage: year.settings.attendanceRequiredPercentage,
        }
      : { ...DEFAULT_YEAR_SETTINGS },
    counts: {
      terms: year._count.terms,
      sessions: year._count.sessions,
      tutorMemberships: year._count.tutorMemberships,
      enrolments: year._count.enrolments,
    },
    createdAt: year.createdAt,
    updatedAt: year.updatedAt,
  };
}

export function requireAdmin(actor: Actor): void {
  if (!hasRole(actor, "ADMIN")) {
    throw new ForbiddenError();
  }
}

function isUniqueViolation(error: unknown): boolean {
  return error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002";
}

export async function createAcademicYear(actor: Actor, input: unknown): Promise<AcademicYearView> {
  requireAdmin(actor);

  const parsed = createAcademicYearSchema.safeParse(input);
  if (!parsed.success) {
    throw new ValidationError("Invalid academic year details", zodFieldErrors(parsed.error));
  }

  const { name, startDate, endDate, classNames, settings } = parsed.data;

  try {
    const year = await prisma.$transaction(async (tx) => {
      const created = await tx.academicYear.create({
        data: {
          name,
          startDate: isoDateToDbDate(startDate),
          endDate: isoDateToDbDate(endDate),
          settings: { create: settings },
          classes: { create: classNames.map((className) => ({ name: className })) },
        },
        include: yearInclude,
      });
      return created;
    });
    return toAcademicYearView(year);
  } catch (error) {
    if (isUniqueViolation(error)) {
      throw new ConflictError("An academic year with this name already exists", {
        name: ["An academic year with this name already exists"],
      });
    }
    throw error;
  }
}

export async function updateAcademicYear(actor: Actor, input: unknown): Promise<AcademicYearView> {
  requireAdmin(actor);

  const parsed = updateAcademicYearSchema.safeParse(input);
  if (!parsed.success) {
    throw new ValidationError("Invalid academic year details", zodFieldErrors(parsed.error));
  }

  const { academicYearId, name, startDate, endDate, status, settings } = parsed.data;

  const existing = await prisma.academicYear.findUnique({ where: { id: academicYearId } });
  if (!existing) {
    throw new NotFoundError("Academic year not found");
  }

  const start = isoDateToDbDate(startDate);
  const end = isoDateToDbDate(endDate);

  const [outsideTerms, outsideSessions] = await Promise.all([
    prisma.academicTerm.count({
      where: {
        academicYearId,
        OR: [{ startDate: { lt: start } }, { endDate: { gt: end } }],
      },
    }),
    prisma.session.count({
      where: {
        academicYearId,
        OR: [{ date: { lt: start } }, { date: { gt: end } }],
      },
    }),
  ]);

  if (outsideTerms + outsideSessions > 0) {
    throw new ValidationError(
      "Existing terms or sessions fall outside the new date range. Update or remove them first.",
    );
  }

  try {
    const year = await prisma.$transaction(async (tx) => {
      await tx.academicYear.update({
        where: { id: academicYearId },
        data: {
          name,
          startDate: start,
          endDate: end,
          status,
        },
      });

      await tx.academicYearSettings.upsert({
        where: { academicYearId },
        update: settings,
        create: { academicYearId, ...settings },
      });

      return tx.academicYear.findUniqueOrThrow({
        where: { id: academicYearId },
        include: yearInclude,
      });
    });

    return toAcademicYearView(year);
  } catch (error) {
    if (isUniqueViolation(error)) {
      throw new ConflictError("An academic year with this name already exists", {
        name: ["An academic year with this name already exists"],
      });
    }
    throw error;
  }
}

export async function listAcademicYears(actor: Actor): Promise<AcademicYearView[]> {
  const accessWhere = buildYearAccessWhere(actor);
  if (!accessWhere) {
    return [];
  }

  const years = await prisma.academicYear.findMany({
    where: accessWhere,
    include: yearInclude,
    orderBy: [{ startDate: "desc" }, { name: "asc" }],
  });
  return years.map(toAcademicYearView);
}

export async function getAcademicYear(
  actor: Actor,
  academicYearId: string,
): Promise<AcademicYearView> {
  const year = await prisma.academicYear.findUnique({
    where: { id: academicYearId },
    include: yearInclude,
  });

  if (!year) {
    throw new NotFoundError("Academic year not found");
  }

  if (!hasRole(actor, "ADMIN")) {
    const participation = await getUserYearParticipation(actor.id, academicYearId);
    if (!canAccessAcademicYear(actor, participation)) {
      throw new ForbiddenError("You do not have access to this academic year");
    }
  }

  return toAcademicYearView(year);
}
