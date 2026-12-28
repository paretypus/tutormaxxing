import { afterAll, describe, expect, it } from "vitest";
import { randomUUID } from "node:crypto";
import { prisma } from "@/src/shared/database/prisma";
import { ConflictError, ForbiddenError, ValidationError } from "@/src/shared/errors/app-error";
import { authenticateUser, createUser, listUsers, type Actor } from "@/src/modules/identity";
import { hashPassword, verifyPassword } from "@/src/modules/identity/infrastructure/password";

const runId = randomUUID().slice(0, 8);
const emailFor = (label: string) => `itest-${runId}-${label}@example.com`;

const adminActor: Actor = { id: "integration-admin", roles: ["ADMIN"] };
const tutorActor: Actor = { id: "integration-tutor", roles: ["TUTOR"] };

describe("identity module (PostgreSQL)", () => {
  afterAll(async () => {
    await prisma.user.deleteMany({ where: { email: { startsWith: `itest-${runId}-` } } });
  });

  it("allows an admin to create an account with hashed password and multiple roles", async () => {
    const email = emailFor("multi");
    const created = await createUser(adminActor, {
      displayName: "Multi Role User",
      email: `  ${email.toUpperCase()} `,
      password: "strong-password-1",
      roles: ["ADMIN", "TUTOR"],
    });

    expect(created.email).toBe(email);
    expect(created.roles.sort()).toEqual(["ADMIN", "TUTOR"]);
    expect(created.accountStatus).toBe("ACTIVE");

    const stored = await prisma.user.findUniqueOrThrow({ where: { email } });
    expect(stored.passwordHash).not.toBe("strong-password-1");
    expect(await verifyPassword(stored.passwordHash, "strong-password-1")).toBe(true);
  });

  it("rejects non-admin actors", async () => {
    const email = emailFor("forbidden");
    await expect(
      createUser(tutorActor, {
        displayName: "Blocked",
        email,
        password: "strong-password-1",
        roles: ["STUDENT"],
      }),
    ).rejects.toBeInstanceOf(ForbiddenError);

    expect(await prisma.user.findUnique({ where: { email } })).toBeNull();
  });

  it("returns validation errors for invalid input", async () => {
    const error = await createUser(adminActor, {
      displayName: "",
      email: "bad-email",
      password: "short",
      roles: [],
    }).catch((caught: unknown) => caught);

    expect(error).toBeInstanceOf(ValidationError);
    const details = (error as ValidationError).details as Record<string, string[]>;
    expect(details.email).toBeDefined();
    expect(details.password).toBeDefined();
    expect(details.roles).toBeDefined();
  });

  it("rejects duplicate emails after normalization", async () => {
    const email = emailFor("dupe");
    const input = {
      displayName: "First",
      email,
      password: "strong-password-1",
      roles: ["STUDENT"],
    };
    await createUser(adminActor, input);

    await expect(
      createUser(adminActor, { ...input, email: ` ${email.toUpperCase()} ` }),
    ).rejects.toBeInstanceOf(ConflictError);
  });

  it("authenticates active users and rejects bad credentials or deactivated accounts", async () => {
    const email = emailFor("auth");
    await createUser(adminActor, {
      displayName: "Auth User",
      email,
      password: "strong-password-1",
      roles: ["TUTOR"],
    });

    const authenticated = await authenticateUser(` ${email.toUpperCase()} `, "strong-password-1");
    expect(authenticated).toMatchObject({
      email,
      displayName: "Auth User",
      roles: ["TUTOR"],
    });

    expect(await authenticateUser(email, "wrong-password")).toBeNull();
    expect(await authenticateUser(emailFor("missing"), "strong-password-1")).toBeNull();

    await prisma.user.update({
      where: { email },
      data: { accountStatus: "DEACTIVATED", passwordHash: await hashPassword("strong-password-1") },
    });
    expect(await authenticateUser(email, "strong-password-1")).toBeNull();
  });

  it("lists users for admins only", async () => {
    const email = emailFor("list");
    await createUser(adminActor, {
      displayName: "Listed User",
      email,
      password: "strong-password-1",
      roles: ["STUDENT"],
    });

    const users = await listUsers(adminActor);
    expect(users.some((user) => user.email === email)).toBe(true);
    expect(JSON.stringify(users)).not.toContain("passwordHash");

    await expect(listUsers(tutorActor)).rejects.toBeInstanceOf(ForbiddenError);
  });
});
