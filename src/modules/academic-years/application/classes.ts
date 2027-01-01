import { Prisma } from "@prisma/client";
import { prisma } from "@/src/shared/database/prisma";
import {
  ConflictError,
  ForbiddenError,
  NotFoundError,
  ValidationError,
} from "@/src/shared/errors/app-error";
import { zodFieldErrors } from "@/src/shared/validation/zod";
import { hasRole, type Actor } from "@/src/modules/identity";
import { getUserYearParticipation } from "./access";
import { canAccessAcademicYear } from "../domain/policies";
import {
  createClassSchema,
  deleteClassSchema,
  renameClassSchema,
} from "../validation/schemas";

export interface ClassView {
  id: string;
  academicYearId: string;
  name: string;
  sessionCount: number;
  enrolmentCount: number;
}

type ClassRecord = Prisma.AcademicClassGetPayload<{
  include: { _count: { select: { sessions: true; enrolments: true } } };
}>;

function toClassView(academicClass: ClassRecord): ClassView {
  return {
    id: academicClass.id,
    academicYearId: academicClass.academicYearId,
    name: academicClass.name,
    sessionCount: academicClass._count.sessions,
    enrolmentCount: academicClass._count.enrolments,
  };
}

const classInclude = {
  _count: { select: { sessions: true, enrolments: true } },
} as const;

async function requireYearAccess(actor: Actor, academicYearId: string): Promise<void> {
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
}

export async function listClasses(actor: Actor, academicYearId: string): Promise<ClassView[]> {
  await requireYearAccess(actor, academicYearId);

  const classes = await prisma.academicClass.findMany({
    where: { academicYearId },
    include: classInclude,
    orderBy: { name: "asc" },
  });

  return classes.map(toClassView);
}

export async function createClass(actor: Actor, input: unknown): Promise<ClassView> {
  if (!hasRole(actor, "ADMIN")) {
    throw new ForbiddenError();
  }

  const parsed = createClassSchema.safeParse(input);
  if (!parsed.success) {
    throw new ValidationError("Invalid class details", zodFieldErrors(parsed.error));
  }

  const { academicYearId, name } = parsed.data;
  const year = await prisma.academicYear.findUnique({ where: { id: academicYearId } });
  if (!year) {
    throw new NotFoundError("Academic year not found");
  }

  try {
    const academicClass = await prisma.academicClass.create({
      data: { academicYearId, name },
      include: classInclude,
    });
    return toClassView(academicClass);
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
      throw new ConflictError("A class with this name already exists for the academic year", {
        name: ["A class with this name already exists for the academic year"],
      });
    }
    throw error;
  }
}

export async function renameClass(actor: Actor, input: unknown): Promise<ClassView> {
  if (!hasRole(actor, "ADMIN")) {
    throw new ForbiddenError();
  }

  const parsed = renameClassSchema.safeParse(input);
  if (!parsed.success) {
    throw new ValidationError("Invalid class details", zodFieldErrors(parsed.error));
  }

  const existing = await prisma.academicClass.findUnique({ where: { id: parsed.data.classId } });
  if (!existing) {
    throw new NotFoundError("Class not found");
  }

  try {
    const academicClass = await prisma.academicClass.update({
      where: { id: existing.id },
      data: { name: parsed.data.name },
      include: classInclude,
    });
    return toClassView(academicClass);
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
      throw new ConflictError("A class with this name already exists for the academic year", {
        name: ["A class with this name already exists for the academic year"],
      });
    }
    throw error;
  }
}

export async function deleteClass(actor: Actor, input: unknown): Promise<{ id: string }> {
  if (!hasRole(actor, "ADMIN")) {
    throw new ForbiddenError();
  }

  const parsed = deleteClassSchema.safeParse(input);
  if (!parsed.success) {
    throw new ValidationError("Invalid class reference", zodFieldErrors(parsed.error));
  }

  const academicClass = await prisma.academicClass.findUnique({
    where: { id: parsed.data.classId },
    include: classInclude,
  });

  if (!academicClass) {
    throw new NotFoundError("Class not found");
  }

  if (academicClass._count.sessions > 0 || academicClass._count.enrolments > 0) {
    throw new ValidationError(
      "This class is linked to sessions or students and cannot be deleted. Reassign or remove those records first.",
    );
  }

  await prisma.academicClass.delete({ where: { id: academicClass.id } });
  return { id: academicClass.id };
}
