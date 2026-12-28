import { PrismaClient } from "@prisma/client";
import { hashPassword } from "../src/modules/identity/infrastructure/password";

const ROLES = ["ADMIN", "TUTOR", "STUDENT"] as const;

const prisma = new PrismaClient();

async function seedRoles(): Promise<Record<string, string>> {
  const roleIds: Record<string, string> = {};
  for (const code of ROLES) {
    const role = await prisma.role.upsert({
      where: { code },
      update: {},
      create: { code },
    });
    roleIds[code] = role.id;
  }
  return roleIds;
}

async function seedAdmin(): Promise<void> {
  const email = process.env.SEED_ADMIN_EMAIL?.trim().toLowerCase();
  const password = process.env.SEED_ADMIN_PASSWORD;

  if (!email || !password) {
    console.log("SEED_ADMIN_EMAIL / SEED_ADMIN_PASSWORD not set; skipping admin seed.");
    return;
  }

  if (password.length < 8) {
    throw new Error("SEED_ADMIN_PASSWORD must be at least 8 characters");
  }

  const adminRole = await prisma.role.findUniqueOrThrow({ where: { code: "ADMIN" } });
  const existing = await prisma.user.findUnique({
    where: { email },
    include: { roles: true },
  });

  if (existing) {
    const hasAdminRole = existing.roles.some((link) => link.roleId === adminRole.id);
    if (!hasAdminRole) {
      await prisma.userRole.create({ data: { userId: existing.id, roleId: adminRole.id } });
    }
    return;
  }

  await prisma.user.create({
    data: {
      email,
      displayName: "SHINE Admin",
      passwordHash: await hashPassword(password),
      roles: { create: { roleId: adminRole.id } },
    },
  });
  console.log(`Seeded admin account ${email}.`);
}

async function main() {
  await seedRoles();
  await seedAdmin();
}

main()
  .then(async () => {
    await prisma.$disconnect();
  })
  .catch(async (error: unknown) => {
    console.error("Seeding failed:", error);
    await prisma.$disconnect();
    process.exit(1);
  });
