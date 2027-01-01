import { Prisma } from "@prisma/client";
import { prisma } from "@/src/shared/database/prisma";
import {
  ConflictError,
  ForbiddenError,
  NotFoundError,
  ValidationError,
} from "@/src/shared/errors/app-error";
import { hasRole, isRoleCode, type RoleCode } from "../domain/roles";
import { hashPassword } from "../infrastructure/password";
import { addUserRoleSchema, createUserSchema } from "../validation/schemas";

export interface Actor {
  id: string;
  roles: readonly RoleCode[];
}

export interface UserSummary {
  id: string;
  email: string;
  displayName: string;
  roles: RoleCode[];
  accountStatus: "ACTIVE" | "DEACTIVATED";
  createdAt: Date;
}

type UserWithRoles = Prisma.UserGetPayload<{
  include: { roles: { include: { role: true } } };
}>;

export function toUserSummary(user: UserWithRoles): UserSummary {
  return {
    id: user.id,
    email: user.email,
    displayName: user.displayName,
    roles: user.roles.map((link) => link.role.code).filter(isRoleCode),
    accountStatus: user.accountStatus,
    createdAt: user.createdAt,
  };
}

export async function createUser(actor: Actor, input: unknown): Promise<UserSummary> {
  if (!hasRole(actor, "ADMIN")) {
    throw new ForbiddenError();
  }

  const parsed = createUserSchema.safeParse(input);
  if (!parsed.success) {
    throw new ValidationError("Invalid user details", parsed.error.flatten().fieldErrors);
  }

  const { displayName, email, password, roles } = parsed.data;
  const passwordHash = await hashPassword(password);

  try {
    const user = await prisma.$transaction(async (tx) => {
      const roleRecords = await Promise.all(
        roles.map((code) =>
          tx.role.upsert({
            where: { code },
            update: {},
            create: { code },
          }),
        ),
      );

      return tx.user.create({
        data: {
          email,
          displayName,
          passwordHash,
          roles: {
            create: roleRecords.map((role) => ({ roleId: role.id })),
          },
        },
        include: { roles: { include: { role: true } } },
      });
    });

    return toUserSummary(user);
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
      throw new ConflictError("An account with this email already exists");
    }
    throw error;
  }
}

export async function addUserRole(actor: Actor, input: unknown): Promise<UserSummary> {
  if (!hasRole(actor, "ADMIN")) {
    throw new ForbiddenError();
  }

  const parsed = addUserRoleSchema.safeParse(input);
  if (!parsed.success) {
    throw new ValidationError("Invalid role details", parsed.error.flatten().fieldErrors);
  }

  const user = await prisma.user.findUnique({
    where: { id: parsed.data.userId },
    include: { roles: { include: { role: true } } },
  });
  if (!user) {
    throw new NotFoundError("User account not found");
  }
  if (user.roles.some((link) => link.role.code === parsed.data.role)) {
    throw new ConflictError("This account already has that role");
  }

  const role = await prisma.role.upsert({
    where: { code: parsed.data.role },
    update: {},
    create: { code: parsed.data.role },
  });
  await prisma.userRole.create({
    data: { userId: user.id, roleId: role.id },
  });

  const updated = await prisma.user.findUniqueOrThrow({
    where: { id: user.id },
    include: { roles: { include: { role: true } } },
  });
  return toUserSummary(updated);
}

export async function listUsers(actor: Actor): Promise<UserSummary[]> {
  if (!hasRole(actor, "ADMIN")) {
    throw new ForbiddenError();
  }

  const users = await prisma.user.findMany({
    include: { roles: { include: { role: true } } },
    orderBy: [{ createdAt: "desc" }, { email: "asc" }],
  });

  return users.map(toUserSummary);
}
