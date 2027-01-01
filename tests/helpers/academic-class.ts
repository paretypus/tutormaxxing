import type { PrismaClient } from "@prisma/client";
import { prisma } from "@/src/shared/database/prisma";

export async function defaultClassId(
  yearId: string,
  db: Pick<PrismaClient, "academicClass"> = prisma,
): Promise<string> {
  const academicClass = await db.academicClass.findFirstOrThrow({
    where: { academicYearId: yearId },
    orderBy: { createdAt: "asc" },
  });
  return academicClass.id;
}
