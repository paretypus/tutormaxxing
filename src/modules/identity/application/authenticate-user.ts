import { prisma } from "@/src/shared/database/prisma";
import { isRoleCode, type RoleCode } from "../domain/roles";
import { hashPassword, verifyPassword } from "../infrastructure/password";

export interface AuthenticatedUser {
  id: string;
  email: string;
  displayName: string;
  roles: RoleCode[];
}

let dummyHashPromise: Promise<string> | undefined;

async function burnVerificationTime(password: string): Promise<void> {
  dummyHashPromise ??= hashPassword("shine-tutoring-dummy-password");
  await verifyPassword(await dummyHashPromise, password);
}

export async function authenticateUser(
  emailInput: string,
  password: string,
): Promise<AuthenticatedUser | null> {
  const email = emailInput.trim().toLowerCase();

  const user = await prisma.user.findUnique({
    where: { email },
    include: { roles: { include: { role: true } } },
  });

  if (!user) {
    await burnVerificationTime(password);
    return null;
  }

  const passwordValid = await verifyPassword(user.passwordHash, password);
  if (!passwordValid) {
    return null;
  }

  if (user.accountStatus !== "ACTIVE") {
    return null;
  }

  return {
    id: user.id,
    email: user.email,
    displayName: user.displayName,
    roles: user.roles.map((link) => link.role.code).filter(isRoleCode),
  };
}
