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
import type { MembershipStatus } from "@/src/modules/academic-years/domain/status";
import {
  addTutorYearMembershipSchema,
  createTutorSchema,
  parseTutorFilters,
  removeTutorYearMembershipSchema,
  updateTutorSchema,
} from "../validation/schemas";

export interface TutorMembershipView {
  id: string;
  academicYearId: string;
  academicYearName: string;
  status: MembershipStatus;
  joinedAt: Date;
}

export interface TutorView {
  id: string;
  userId: string;
  displayName: string;
  email: string;
  contactNumber: string;
  memberships: TutorMembershipView[];
  createdAt: Date;
  updatedAt: Date;
}

const tutorInclude = {
  user: true,
  memberships: {
    include: { academicYear: { select: { id: true, name: true } } },
    orderBy: { joinedAt: "desc" as const },
  },
} as const;

type TutorRecord = Prisma.TutorProfileGetPayload<{ include: typeof tutorInclude }>;

function toTutorView(profile: TutorRecord): TutorView {
  return {
    id: profile.id,
    userId: profile.userId,
    displayName: profile.user.displayName,
    email: profile.user.email,
    contactNumber: profile.contactNumber,
    memberships: profile.memberships.map((membership) => ({
      id: membership.id,
      academicYearId: membership.academicYearId,
      academicYearName: membership.academicYear.name,
      status: membership.status as MembershipStatus,
      joinedAt: membership.joinedAt,
    })),
    createdAt: profile.createdAt,
    updatedAt: profile.updatedAt,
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

export async function createTutor(actor: Actor, input: unknown): Promise<TutorView> {
  requireAdmin(actor);

  const parsed = createTutorSchema.safeParse(input);
  if (!parsed.success) {
    throw new ValidationError("Invalid tutor details", zodFieldErrors(parsed.error));
  }

  if (parsed.data.accountMode === "existing") {
    const { userId, contactNumber } = parsed.data;
    const user = await prisma.user.findUnique({
      where: { id: userId },
      include: { tutorProfile: true },
    });

    if (!user) {
      throw new NotFoundError("User account not found");
    }
    if (user.tutorProfile) {
      throw new ConflictError("This account already has a tutor profile", {
        userId: ["This account already has a tutor profile"],
      });
    }

    try {
      const profile = await prisma.$transaction(async (tx) => {
        const tutorRole = await tx.role.upsert({
          where: { code: "TUTOR" },
          update: {},
          create: { code: "TUTOR" },
        });
        await tx.userRole.upsert({
          where: { userId_roleId: { userId, roleId: tutorRole.id } },
          update: {},
          create: { userId, roleId: tutorRole.id },
        });
        return tx.tutorProfile.create({
          data: { userId, contactNumber },
          include: tutorInclude,
        });
      });
      return toTutorView(profile);
    } catch (error) {
      if (isUniqueViolation(error)) {
        throw new ConflictError("This account already has a tutor profile", {
          userId: ["This account already has a tutor profile"],
        });
      }
      throw error;
    }
  }

  const { displayName, email, password, contactNumber } = parsed.data;
  const passwordHash = await hashPassword(password);

  try {
    const profile = await prisma.$transaction(async (tx) => {
      const tutorRole = await tx.role.upsert({
        where: { code: "TUTOR" },
        update: {},
        create: { code: "TUTOR" },
      });
      const user = await tx.user.create({
        data: {
          email,
          displayName,
          passwordHash,
          roles: { create: { roleId: tutorRole.id } },
          tutorProfile: { create: { contactNumber } },
        },
      });
      return tx.tutorProfile.findUniqueOrThrow({
        where: { userId: user.id },
        include: tutorInclude,
      });
    });
    return toTutorView(profile);
  } catch (error) {
    if (isUniqueViolation(error)) {
      throw new ConflictError("An account with this email already exists", {
        email: ["An account with this email already exists"],
      });
    }
    throw error;
  }
}

export async function updateTutor(actor: Actor, input: unknown): Promise<TutorView> {
  requireAdmin(actor);

  const parsed = updateTutorSchema.safeParse(input);
  if (!parsed.success) {
    throw new ValidationError("Invalid tutor details", zodFieldErrors(parsed.error));
  }

  const { tutorProfileId, displayName, contactNumber } = parsed.data;
  const existing = await prisma.tutorProfile.findUnique({ where: { id: tutorProfileId } });
  if (!existing) {
    throw new NotFoundError("Tutor not found");
  }

  const profile = await prisma.$transaction(async (tx) => {
    await tx.user.update({
      where: { id: existing.userId },
      data: { displayName },
    });
    await tx.tutorProfile.update({
      where: { id: tutorProfileId },
      data: { contactNumber },
    });
    return tx.tutorProfile.findUniqueOrThrow({
      where: { id: tutorProfileId },
      include: tutorInclude,
    });
  });

  return toTutorView(profile);
}

export async function listTutors(
  actor: Actor,
  rawFilters: Record<string, string | string[] | undefined> = {},
): Promise<TutorView[]> {
  requireAdmin(actor);

  const filters = parseTutorFilters(rawFilters);
  const where: Prisma.TutorProfileWhereInput = {};

  if (filters.search) {
    where.OR = [
      { contactNumber: { contains: filters.search, mode: "insensitive" } },
      { user: { displayName: { contains: filters.search, mode: "insensitive" } } },
      { user: { email: { contains: filters.search, mode: "insensitive" } } },
    ];
  }

  if (filters.academicYearId) {
    where.memberships = {
      some: { academicYearId: filters.academicYearId, status: "ACTIVE" },
    };
  }

  const profiles = await prisma.tutorProfile.findMany({
    where,
    include: tutorInclude,
    orderBy: { user: { displayName: "asc" } },
  });

  return profiles.map(toTutorView);
}

export async function getTutor(actor: Actor, tutorProfileId: string): Promise<TutorView> {
  requireAdmin(actor);

  const profile = await prisma.tutorProfile.findUnique({
    where: { id: tutorProfileId },
    include: tutorInclude,
  });

  if (!profile) {
    throw new NotFoundError("Tutor not found");
  }

  return toTutorView(profile);
}

export async function addTutorYearMembership(
  actor: Actor,
  input: unknown,
): Promise<TutorMembershipView> {
  requireAdmin(actor);

  const parsed = addTutorYearMembershipSchema.safeParse(input);
  if (!parsed.success) {
    throw new ValidationError("Invalid membership details", zodFieldErrors(parsed.error));
  }

  const { tutorProfileId, academicYearId } = parsed.data;
  const [profile, year] = await Promise.all([
    prisma.tutorProfile.findUnique({ where: { id: tutorProfileId } }),
    prisma.academicYear.findUnique({ where: { id: academicYearId } }),
  ]);

  if (!profile) {
    throw new NotFoundError("Tutor not found");
  }
  if (!year) {
    throw new NotFoundError("Academic year not found");
  }

  const existing = await prisma.tutorYearMembership.findUnique({
    where: {
      academicYearId_tutorProfileId: { academicYearId, tutorProfileId },
    },
    include: { academicYear: { select: { id: true, name: true } } },
  });

  if (existing) {
    if (existing.status === "ACTIVE") {
      throw new ConflictError("Tutor is already a member of this academic year", {
        academicYearId: ["Tutor is already a member of this academic year"],
      });
    }
    const reactivated = await prisma.tutorYearMembership.update({
      where: { id: existing.id },
      data: { status: "ACTIVE" },
      include: { academicYear: { select: { id: true, name: true } } },
    });
    return {
      id: reactivated.id,
      academicYearId: reactivated.academicYearId,
      academicYearName: reactivated.academicYear.name,
      status: reactivated.status as MembershipStatus,
      joinedAt: reactivated.joinedAt,
    };
  }

  const created = await prisma.tutorYearMembership.create({
    data: { academicYearId, tutorProfileId },
    include: { academicYear: { select: { id: true, name: true } } },
  });

  return {
    id: created.id,
    academicYearId: created.academicYearId,
    academicYearName: created.academicYear.name,
    status: created.status as MembershipStatus,
    joinedAt: created.joinedAt,
  };
}

export async function removeTutorYearMembership(
  actor: Actor,
  input: unknown,
): Promise<{ id: string }> {
  requireAdmin(actor);

  const parsed = removeTutorYearMembershipSchema.safeParse(input);
  if (!parsed.success) {
    throw new ValidationError("Invalid membership reference", zodFieldErrors(parsed.error));
  }

  const membership = await prisma.tutorYearMembership.findUnique({
    where: { id: parsed.data.membershipId },
  });
  if (!membership) {
    throw new NotFoundError("Membership not found");
  }

  await prisma.tutorYearMembership.update({
    where: { id: membership.id },
    data: { status: "INACTIVE" },
  });
  return { id: membership.id };
}

export interface LinkableAccount {
  id: string;
  displayName: string;
  email: string;
  roles: string[];
}

export async function listLinkableAccounts(actor: Actor): Promise<LinkableAccount[]> {
  requireAdmin(actor);

  const users = await prisma.user.findMany({
    where: { tutorProfile: { is: null } },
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
