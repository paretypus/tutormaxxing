import { describe, expect, it } from "vitest";
import { hashPassword, verifyPassword } from "@/src/modules/identity/infrastructure/password";

describe("password hashing", () => {
  it("hashes a password to an argon2id hash and verifies it", async () => {
    const hash = await hashPassword("correct horse battery staple");

    expect(hash).not.toBe("correct horse battery staple");
    expect(hash.startsWith("$argon2id$")).toBe(true);
    expect(await verifyPassword(hash, "correct horse battery staple")).toBe(true);
  });

  it("rejects an incorrect password", async () => {
    const hash = await hashPassword("correct horse battery staple");
    expect(await verifyPassword(hash, "wrong password")).toBe(false);
  });

  it("uses a unique salt per hash", async () => {
    const first = await hashPassword("same password");
    const second = await hashPassword("same password");
    expect(first).not.toBe(second);
    expect(await verifyPassword(first, "same password")).toBe(true);
    expect(await verifyPassword(second, "same password")).toBe(true);
  });

  it("returns false for malformed hashes", async () => {
    expect(await verifyPassword("not-a-hash", "any password")).toBe(false);
  });
});
