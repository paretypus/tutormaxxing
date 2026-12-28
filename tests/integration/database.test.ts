import { randomUUID } from "node:crypto";
import { afterAll, describe, expect, it } from "vitest";
import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

describe("database foundation", () => {
  afterAll(async () => {
    await prisma.$disconnect();
  });

  it("connects to PostgreSQL", async () => {
    const result = await prisma.$queryRaw<Array<{ one: number }>>`SELECT 1 AS one`;
    expect(result[0]?.one).toBe(1);
  });

  it("persists a role and enforces unique role codes", async () => {
    const code = `TEST_ROLE_${randomUUID()}`;
    await prisma.role.create({ data: { code } });

    try {
      await expect(prisma.role.create({ data: { code } })).rejects.toThrow();
    } finally {
      await prisma.role.delete({ where: { code } });
    }
  });

  it("persists a user with roles and cascades role links on delete", async () => {
    const role = await prisma.role.create({
      data: { code: `TEST_ROLE_${randomUUID()}` },
    });
    const user = await prisma.user.create({
      data: {
        email: `test-${randomUUID()}@example.com`,
        passwordHash: "not-a-real-hash",
        displayName: "Integration Test User",
        roles: { create: { roleId: role.id } },
      },
      include: { roles: true },
    });

    try {
      expect(user.roles).toHaveLength(1);
      expect(user.accountStatus).toBe("ACTIVE");
    } finally {
      await prisma.user.delete({ where: { id: user.id } });
      await prisma.role.delete({ where: { id: role.id } });
    }
  });
});
