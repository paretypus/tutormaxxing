import { isRoleCode, type RoleCode } from "@/src/modules/identity/domain/roles";
import { prisma } from "../database/prisma";
import { AuthenticationError, ForbiddenError } from "../errors/app-error";
import { auth } from "./auth";

export interface AuthenticatedActor {
  id: string;
  email: string;
  displayName: string;
  roles: RoleCode[];
}

export async function getCurrentActor(): Promise<AuthenticatedActor | null> {
  const session = await auth();
  const userId = session?.user?.id;

  if (!userId) {
    return null;
  }

  const user = await prisma.user.findUnique({
    where: { id: userId },
    include: { roles: { include: { role: true } } },
  });

  if (!user || user.accountStatus !== "ACTIVE") {
    return null;
  }

  return {
    id: user.id,
    email: user.email,
    displayName: user.displayName,
    roles: user.roles.map((link) => link.role.code).filter(isRoleCode),
  };
}

export async function requireAuthenticatedUser(): Promise<AuthenticatedActor> {
  const actor = await getCurrentActor();
  if (!actor) {
    throw new AuthenticationError();
  }
  return actor;
}

export async function requireRole(role: RoleCode): Promise<AuthenticatedActor> {
  const actor = await requireAuthenticatedUser();
  if (!actor.roles.includes(role)) {
    throw new ForbiddenError();
  }
  return actor;
}
