import { Prisma } from "@prisma/client";
import { prisma } from "@/src/shared/database/prisma";
import {
  ConflictError,
  ForbiddenError,
  NotFoundError,
  ValidationError,
} from "@/src/shared/errors/app-error";
import { zodFieldErrors } from "@/src/shared/validation/zod";
import { dbDateToIsoDate, isoDateToDbDate } from "@/src/shared/time/calendar";
import { hasRole, type Actor } from "@/src/modules/identity";
import { getUserYearParticipation } from "./access";
import { canAccessAcademicYear } from "../domain/policies";
import { createTermSchema, deleteTermSchema } from "../validation/schemas";

export interface TermView {
  id: string;
  academicYearId: string;
  name: string;
  startDate: string;
  endDate: string;
  sessionCount: number;
}

type TermRecord = Prisma.AcademicTermGetPayload<{
  include: { _count: { select: { sessions: true } } };
}>;

function toTermView(term: TermRecord): TermView {
  return {
    id: term.id,
    academicYearId: term.academicYearId,
    name: term.name,
    startDate: dbDateToIsoDate(term.startDate),
    endDate: dbDateToIsoDate(term.endDate),
    sessionCount: term._count.sessions,
  };
}

export async function listTerms(actor: Actor, academicYearId: string): Promise<TermView[]> {
  const year = await prisma.academicYear.findUnique({ where: { id: academicYearId } });
  if (!year) {
    throw new NotFoundError("Academic year not found");
  }

  if (!hasRole(actor, "ADMIN")) {
    const participation = await getUserYearParticipation(actor.id, academicYearId);
    if (!canAccessAcademicYear(actor, participation)) {
      throw new ForbiddenError("You do not have access to this academic year");
    }
  }

  const terms = await prisma.academicTerm.findMany({
    where: { academicYearId },
    include: { _count: { select: { sessions: true } } },
    orderBy: [{ startDate: "asc" }, { name: "asc" }],
  });

  return terms.map(toTermView);
}

export async function createTerm(actor: Actor, input: unknown): Promise<TermView> {
  if (!hasRole(actor, "ADMIN")) {
    throw new ForbiddenError();
  }

  const parsed = createTermSchema.safeParse(input);
  if (!parsed.success) {
    throw new ValidationError("Invalid term details", zodFieldErrors(parsed.error));
  }

  const { academicYearId, name, startDate, endDate } = parsed.data;

  const year = await prisma.academicYear.findUnique({ where: { id: academicYearId } });
  if (!year) {
    throw new NotFoundError("Academic year not found");
  }

  const yearStart = dbDateToIsoDate(year.startDate);
  const yearEnd = dbDateToIsoDate(year.endDate);
  const fieldErrors: Record<string, string[]> = {};

  if (startDate < yearStart || startDate > yearEnd) {
    fieldErrors.startDate = ["Term start date must be within the academic year"];
  }
  if (endDate < yearStart || endDate > yearEnd) {
    fieldErrors.endDate = ["Term end date must be within the academic year"];
  }
  if (Object.keys(fieldErrors).length > 0) {
    throw new ValidationError("Invalid term dates", fieldErrors);
  }

  const start = isoDateToDbDate(startDate);
  const end = isoDateToDbDate(endDate);

  const overlapping = await prisma.academicTerm.count({
    where: {
      academicYearId,
      startDate: { lte: end },
      endDate: { gte: start },
    },
  });
  if (overlapping > 0) {
    throw new ValidationError("Term dates overlap an existing term", {
      startDate: ["Term dates overlap an existing term"],
    });
  }

  try {
    const term = await prisma.academicTerm.create({
      data: { academicYearId, name, startDate: start, endDate: end },
      include: { _count: { select: { sessions: true } } },
    });
    return toTermView(term);
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
      throw new ConflictError("A term with this name already exists for the academic year", {
        name: ["A term with this name already exists for the academic year"],
      });
    }
    throw error;
  }
}

export async function deleteTerm(actor: Actor, input: unknown): Promise<{ id: string }> {
  if (!hasRole(actor, "ADMIN")) {
    throw new ForbiddenError();
  }

  const parsed = deleteTermSchema.safeParse(input);
  if (!parsed.success) {
    throw new ValidationError("Invalid term reference", zodFieldErrors(parsed.error));
  }

  const term = await prisma.academicTerm.findUnique({
    where: { id: parsed.data.termId },
    include: { _count: { select: { sessions: true } } },
  });

  if (!term) {
    throw new NotFoundError("Term not found");
  }

  if (term._count.sessions > 0) {
    throw new ValidationError(
      "This term is linked to sessions and cannot be deleted. Reassign or remove those sessions first.",
    );
  }

  await prisma.academicTerm.delete({ where: { id: term.id } });
  return { id: term.id };
}
