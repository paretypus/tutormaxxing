import { describe, expect, it } from "vitest";
import { createUserSchema, credentialsSchema } from "@/src/modules/identity/validation/schemas";

describe("createUserSchema", () => {
  const valid = {
    displayName: "  Ada Lovelace  ",
    email: "  Ada@Example.COM ",
    password: "a-strong-password",
    roles: ["ADMIN", "TUTOR"],
  };

  it("normalizes name and email and deduplicates roles", () => {
    const parsed = createUserSchema.parse({
      ...valid,
      roles: ["ADMIN", "TUTOR", "ADMIN"],
    });

    expect(parsed.displayName).toBe("Ada Lovelace");
    expect(parsed.email).toBe("ada@example.com");
    expect(parsed.roles).toEqual(["ADMIN", "TUTOR"]);
  });

  it("rejects an invalid email", () => {
    const result = createUserSchema.safeParse({ ...valid, email: "not-an-email" });
    expect(result.success).toBe(false);
  });

  it("rejects a short password", () => {
    const result = createUserSchema.safeParse({ ...valid, password: "short" });
    expect(result.success).toBe(false);
    if (!result.success) {
      expect(result.error.flatten().fieldErrors.password?.[0]).toMatch(/at least 8/);
    }
  });

  it("requires at least one valid role", () => {
    expect(createUserSchema.safeParse({ ...valid, roles: [] }).success).toBe(false);
    expect(createUserSchema.safeParse({ ...valid, roles: ["SUPERUSER"] }).success).toBe(false);
  });

  it("requires a non-empty name", () => {
    expect(createUserSchema.safeParse({ ...valid, displayName: "   " }).success).toBe(false);
  });
});

describe("credentialsSchema", () => {
  it("normalizes email and requires a password", () => {
    const parsed = credentialsSchema.parse({
      email: " USER@Example.com ",
      password: "secret",
    });
    expect(parsed.email).toBe("user@example.com");

    expect(credentialsSchema.safeParse({ email: "user@example.com", password: "" }).success).toBe(
      false,
    );
  });
});
