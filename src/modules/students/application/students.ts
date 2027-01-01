import { Prisma } from "@prisma/client";
import { prisma } from "@/src/shared/database/prisma";
import {
  ConflictError,
  ForbiddenError,
  NotFoundError,
  ValidationError,
} from "@/src/shared/errors/app-error";
import { zodFieldErrors } from "@/src/shared/validation/zod";
import { hasRole, hashPassword, type Actor } from "@/src/modules/identity";
import type { EnglishLevel, StudentStatus } from "../domain/profile";
import {
  changeEnrolmentClassSchema,
  createStudentSchema,
  discontinueEnrolmentSchema,
  enrolStudentSchema,
  parseStudentFilters,
  updateStudentSchema,
} from "../validation/schemas";

export interface EnrolmentView {
  id: string;
  academicYearId: string;
  academicYearName: string;
  classId: string;
  className: string;
  status: StudentStatus;
  enrolledAt: Date;
}

export interface StudentView {
  id: string;
  userId: string | null;
  loginEmail: string | null;
  name: string;
  grade: string;
  school: string;
  phone: string | null;
  englishLevel: EnglishLevel;
  guardianName: string | null;
  guardianContact: string | null;
  depositStatus: string | null;
  enrolments: EnrolmentView[];
  createdAt: Date;
  updatedAt: Date;
}

const studentInclude = {
  user: { select: { id: true, email: true } },
  enrolments: {
    include: {
      academicYear: { select: { id: true, name: true } },
      academicClass: { select: { id: true, name: true } },
    },
    orderBy: { enrolledAt: "desc" as const },
  },
} as const;

type StudentRecord = Prisma.StudentProfileGetPayload<{ include: typeof studentInclude }>;

const enrolmentInclude = {
  academicYear: { select: { id: true, name: true } },
  academicClass: { select: { id: true, name: true } },
} as const;

function toEnrolmentView(
  enrolment: Prisma.StudentEnrolmentGetPayload<{
    include: typeof enrolmentInclude;
  }>,
): EnrolmentView {
  return {
    id: enrolment.id,
    academicYearId: enrolment.academicYearId,
    academicYearName: enrolment.academicYear.name,
    classId: enrolment.classId,
    className: enrolment.academicClass.name,
    status: enrolment.status as StudentStatus,
    enrolledAt: enrolment.enrolledAt,
  };
}

function toStudentView(student: StudentRecord): StudentView {
  return {
    id: student.id,
    userId: student.userId,
    loginEmail: student.user?.email ?? null,
    name: student.name,
    grade: student.grade,
    school: student.school,
    phone: student.phone,
    englishLevel: student.englishLevel as EnglishLevel,
    guardianName: student.guardianName,
    guardianContact: student.guardianContact,
    depositStatus: student.depositStatus,
    enrolments: student.enrolments.map(toEnrolmentView),
    createdAt: student.createdAt,
    updatedAt: student.updatedAt,
  };
}

function requireAdmin(actor: Actor): void {
  if (!hasRole(actor, "ADMIN")) {
    throw new ForbiddenError();
  }
}

function isUniqueViolation(error: unknown): boolean {
  return error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002";
}

export async function createStudent(actor: Actor, input: unknown): Promise<StudentView> {
  requireAdmin(actor);

  const parsed = createStudentSchema.safeParse(input);
  if (!parsed.success) {
    throw new ValidationError("Invalid student details", zodFieldErrors(parsed.error));
  }

  const {
    name,
    grade,
    school,
    phone,
    englishLevel,
    guardianName,
    guardianContact,
    depositStatus,
    loginEmail,
    loginPassword,
    userId: existingUserId,
  } = parsed.data;
  const accountMode = parsed.data.accountMode ?? (loginEmail || loginPassword ? "new" : "none");

  const profileData = {
    name,
    grade,
    school,
    phone: phone ?? null,
    englishLevel,
    guardianName: guardianName ?? null,
    guardianContact: guardianContact ?? null,
    depositStatus: depositStatus ?? null,
  };

  if (accountMode === "existing") {
    const user = await prisma.user.findUnique({
      where: { id: existingUserId },
      include: { studentProfile: true, roles: { include: { role: true } } },
    });
    if (!user) {
      throw new NotFoundError("User account not found");
    }
    if (user.studentProfile) {
      throw new ConflictError("This account already has a student profile", {
        userId: ["This account already has a student profile"],
      });
    }
    if (!user.roles.some((link) => link.role.code === "STUDENT")) {
      throw new ValidationError("Select an account with the Student role", {
        userId: ["Select an account with the Student role"],
      });
    }

    try {
      const student = await prisma.$transaction(async (tx) => {
        return tx.studentProfile.create({
          data: { ...profileData, userId: user.id },
          include: studentInclude,
        });
      });
      return toStudentView(student);
    } catch (error) {
      if (isUniqueViolation(error)) {
        throw new ConflictError("This account already has a student profile", {
          userId: ["This account already has a student profile"],
        });
      }
      throw error;
    }
  }

  try {
    const student = await prisma.$transaction(async (tx) => {
      let userId: string | undefined;

      if (accountMode === "new" && loginEmail && loginPassword) {
        const studentRole = await tx.role.upsert({
          where: { code: "STUDENT" },
          update: {},
          create: { code: "STUDENT" },
        });
        const passwordHash = await hashPassword(loginPassword);
        const user = await tx.user.create({
          data: {
            email: loginEmail,
            displayName: name,
            passwordHash,
            roles: { create: { roleId: studentRole.id } },
          },
        });
        userId = user.id;
      }

      return tx.studentProfile.create({
        data: { ...profileData, ...(userId ? { userId } : {}) },
        include: studentInclude,
      });
    });

    return toStudentView(student);
  } catch (error) {
    if (isUniqueViolation(error)) {
      throw new ConflictError("An account with this email already exists", {
        loginEmail: ["An account with this email already exists"],
      });
    }
    throw error;
  }
}

export interface LinkableStudentAccount {
  id: string;
  displayName: string;
  email: string;
  roles: string[];
}

export async function listLinkableStudentAccounts(actor: Actor): Promise<LinkableStudentAccount[]> {
  requireAdmin(actor);

  const users = await prisma.user.findMany({
    where: {
      studentProfile: { is: null },
      roles: { some: { role: { code: "STUDENT" } } },
    },
    include: { roles: { include: { role: true } } },
    orderBy: { displayName: "asc" },
  });

  return users.map((user) => ({
    id: user.id,
    displayName: user.displayName,
    email: user.email,
    roles: user.roles.map((link) => link.role.code),
  }));
}

export async function updateStudent(actor: Actor, input: unknown): Promise<StudentView> {
  requireAdmin(actor);

  const parsed = updateStudentSchema.safeParse(input);
  if (!parsed.success) {
    throw new ValidationError("Invalid student details", zodFieldErrors(parsed.error));
  }

  const { studentProfileId, ...fields } = parsed.data;
  const existing = await prisma.studentProfile.findUnique({ where: { id: studentProfileId } });
  if (!existing) {
    throw new NotFoundError("Student not found");
  }

  const student = await prisma.studentProfile.update({
    where: { id: studentProfileId },
    data: {
      name: fields.name,
      grade: fields.grade,
      school: fields.school,
      phone: fields.phone ?? null,
      englishLevel: fields.englishLevel,
      guardianName: fields.guardianName ?? null,
      guardianContact: fields.guardianContact ?? null,
      depositStatus: fields.depositStatus ?? null,
    },
    include: studentInclude,
  });

  return toStudentView(student);
}

export async function getStudent(actor: Actor, studentProfileId: string): Promise<StudentView> {
  requireAdmin(actor);

  const student = await prisma.studentProfile.findUnique({
    where: { id: studentProfileId },
    include: studentInclude,
  });

  if (!student) {
    throw new NotFoundError("Student not found");
  }

  return toStudentView(student);
}

export async function listStudents(
  actor: Actor,
  rawFilters: Record<string, string | string[] | undefined> = {},
): Promise<StudentView[]> {
  requireAdmin(actor);

  const filters = parseStudentFilters(rawFilters);
  const where: Prisma.StudentProfileWhereInput = {};
  const and: Prisma.StudentProfileWhereInput[] = [];

  if (filters.search) {
    and.push({
      OR: [
        { name: { contains: filters.search, mode: "insensitive" } },
        { school: { contains: filters.search, mode: "insensitive" } },
        { phone: { contains: filters.search, mode: "insensitive" } },
        { user: { email: { contains: filters.search, mode: "insensitive" } } },
      ],
    });
  }

  if (filters.grade) {
    and.push({ grade: { contains: filters.grade, mode: "insensitive" } });
  }

  if (filters.englishLevel) {
    where.englishLevel = filters.englishLevel;
  }

  if (filters.academicYearId || filters.classId || filters.status) {
    where.enrolments = {
      some: {
        ...(filters.academicYearId ? { academicYearId: filters.academicYearId } : {}),
        ...(filters.classId ? { classId: filters.classId } : {}),
        ...(filters.status ? { status: filters.status } : {}),
      },
    };
  }

  if (and.length > 0) {
    where.AND = and;
  }

  const students = await prisma.studentProfile.findMany({
    where,
    include: studentInclude,
    orderBy: { name: "asc" },
  });

  return students.map(toStudentView);
}

export async function addEnrolment(actor: Actor, input: unknown): Promise<EnrolmentView> {
  requireAdmin(actor);

  const parsed = enrolStudentSchema.safeParse(input);
  if (!parsed.success) {
    throw new ValidationError("Invalid enrolment details", zodFieldErrors(parsed.error));
  }

  const { studentProfileId, academicYearId, classId } = parsed.data;
  const [student, year, academicClass] = await Promise.all([
    prisma.studentProfile.findUnique({ where: { id: studentProfileId } }),
    prisma.academicYear.findUnique({ where: { id: academicYearId } }),
    prisma.academicClass.findUnique({ where: { id: classId } }),
  ]);

  if (!student) {
    throw new NotFoundError("Student not found");
  }
  if (!year) {
    throw new NotFoundError("Academic year not found");
  }
  if (!academicClass || academicClass.academicYearId !== academicYearId) {
    throw new ValidationError("Selected class does not belong to this academic year", {
      classId: ["Selected class does not belong to this academic year"],
    });
  }

  const existing = await prisma.studentEnrolment.findUnique({
    where: {
      academicYearId_studentProfileId: { academicYearId, studentProfileId },
    },
  });

  if (existing) {
    throw new ConflictError("Student is already enrolled in this academic year", {
      academicYearId: ["Student is already enrolled in this academic year"],
    });
  }

  const enrolment = await prisma.studentEnrolment.create({
    data: { academicYearId, classId, studentProfileId, status: "TRIAL" },
    include: enrolmentInclude,
  });

  return toEnrolmentView(enrolment);
}

export async function changeEnrolmentClass(actor: Actor, input: unknown): Promise<EnrolmentView> {
  requireAdmin(actor);

  const parsed = changeEnrolmentClassSchema.safeParse(input);
  if (!parsed.success) {
    throw new ValidationError("Invalid class change", zodFieldErrors(parsed.error));
  }

  const existing = await prisma.studentEnrolment.findUnique({
    where: { id: parsed.data.enrolmentId },
  });
  if (!existing) {
    throw new NotFoundError("Enrolment not found");
  }
  if (existing.status === "DISCONTINUED") {
    throw new ValidationError("Discontinued enrolments cannot change class", {
      classId: ["Discontinued enrolments cannot change class"],
    });
  }

  const academicClass = await prisma.academicClass.findUnique({
    where: { id: parsed.data.classId },
  });
  if (!academicClass || academicClass.academicYearId !== existing.academicYearId) {
    throw new ValidationError("Selected class does not belong to this academic year", {
      classId: ["Selected class does not belong to this academic year"],
    });
  }

  if (existing.classId === academicClass.id) {
    throw new ValidationError("Student is already in this class", {
      classId: ["Student is already in this class"],
    });
  }

  const confirmedPairings = await prisma.sessionAssignment.count({
    where: { studentEnrolmentId: existing.id, status: "CONFIRMED" },
  });
  if (confirmedPairings > 0) {
    throw new ValidationError(
      "This student has confirmed pairings and cannot change class. Remove those pairings first.",
      {
        classId: [
          "This student has confirmed pairings and cannot change class. Remove those pairings first.",
        ],
      },
    );
  }

  const enrolment = await prisma.$transaction(async (tx) => {
    await tx.sessionAssignment.deleteMany({
      where: { studentEnrolmentId: existing.id, status: "DRAFT" },
    });
    return tx.studentEnrolment.update({
      where: { id: existing.id },
      data: { classId: academicClass.id },
      include: enrolmentInclude,
    });
  });

  return toEnrolmentView(enrolment);
}

export async function discontinueEnrolment(actor: Actor, input: unknown): Promise<EnrolmentView> {
  requireAdmin(actor);

  const parsed = discontinueEnrolmentSchema.safeParse(input);
  if (!parsed.success) {
    throw new ValidationError("Invalid enrolment reference", zodFieldErrors(parsed.error));
  }

  const existing = await prisma.studentEnrolment.findUnique({
    where: { id: parsed.data.enrolmentId },
  });
  if (!existing) {
    throw new NotFoundError("Enrolment not found");
  }

  const enrolment = await prisma.studentEnrolment.update({
    where: { id: existing.id },
    data: { status: "DISCONTINUED" },
    include: enrolmentInclude,
  });

  return toEnrolmentView(enrolment);
}
