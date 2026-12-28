import type { Prisma, PrismaClient } from "@prisma/client";
import { prisma } from "@/src/shared/database/prisma";
import { hasRole } from "@/src/modules/identity/domain/roles";
import type { YearAccessActor, YearParticipation } from "../domain/policies";

type AccessDb = Pick<PrismaClient, "tutorYearMembership" | "studentEnrolment">;

export async function getUserYearParticipation(
  userId: string,
  academicYearId: string,
  db: AccessDb = prisma,
): Promise<YearParticipation> {
  const [tutorCount, studentCount] = await Promise.all([
    db.tutorYearMembership.count({
      where: {
        academicYearId,
        status: "ACTIVE",
        tutorProfile: { userId },
      },
    }),
    db.studentEnrolment.count({
      where: {
        academicYearId,
        studentProfile: { userId },
      },
    }),
  ]);

  return { tutor: tutorCount > 0, student: studentCount > 0 };
}

export function buildYearAccessWhere(actor: YearAccessActor): Prisma.AcademicYearWhereInput | null {
  if (hasRole(actor, "ADMIN")) {
    return {};
  }

  const or: Prisma.AcademicYearWhereInput[] = [];

  if (hasRole(actor, "TUTOR")) {
    or.push({
      tutorMemberships: {
        some: {
          status: "ACTIVE",
          tutorProfile: { userId: actor.id },
        },
      },
    });
  }

  if (hasRole(actor, "STUDENT")) {
    or.push({
      enrolments: {
        some: {
          studentProfile: { userId: actor.id },
        },
      },
    });
  }

  return or.length > 0 ? { OR: or } : null;
}
