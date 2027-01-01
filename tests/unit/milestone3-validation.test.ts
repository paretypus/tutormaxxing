import { describe, expect, it } from "vitest";
import {
  createStudentSchema,
  updateStudentSchema,
} from "@/src/modules/students/validation/schemas";
import { createTutorSchema, updateTutorSchema } from "@/src/modules/tutors/validation/schemas";

describe("student validation", () => {
  const base = {
    name: "  Ada Chan ",
    grade: "Form 2",
    school: "Bright Academy",
    englishLevel: "FUNCTIONAL_ENGLISH",
  };

  it("accepts a profile without login and normalizes optional blanks", () => {
    const parsed = createStudentSchema.parse({
      ...base,
      phone: "",
      guardianName: " ",
      guardianContact: "",
      depositStatus: "",
      loginEmail: "",
      loginPassword: "",
    });

    expect(parsed.name).toBe("Ada Chan");
    expect(parsed.phone).toBeUndefined();
    expect(parsed.guardianName).toBeUndefined();
    expect(parsed.loginEmail).toBeUndefined();
    expect(parsed.loginPassword).toBeUndefined();
  });

  it("accepts a profile with login and lowercases the email", () => {
    const parsed = createStudentSchema.parse({
      ...base,
      loginEmail: "  ADA@Example.com ",
      loginPassword: "strong-password-1",
    });
    expect(parsed.loginEmail).toBe("ada@example.com");
  });

  it("requires an account when linking an existing student login", () => {
    const missingAccount = createStudentSchema.safeParse({
      ...base,
      accountMode: "existing",
    });
    expect(missingAccount.success).toBe(false);
    if (!missingAccount.success) {
      expect(missingAccount.error.flatten().fieldErrors.userId).toBeDefined();
    }
  });

  it("requires email and password together for a student login", () => {
    const missingPassword = createStudentSchema.safeParse({
      ...base,
      loginEmail: "ada@example.com",
    });
    expect(missingPassword.success).toBe(false);
    if (!missingPassword.success) {
      expect(missingPassword.error.flatten().fieldErrors.loginPassword).toBeDefined();
    }

    const missingEmail = createStudentSchema.safeParse({
      ...base,
      loginPassword: "strong-password-1",
    });
    expect(missingEmail.success).toBe(false);
    if (!missingEmail.success) {
      expect(missingEmail.error.flatten().fieldErrors.loginEmail).toBeDefined();
    }
  });

  it("rejects invalid english level and required missing fields", () => {
    expect(createStudentSchema.safeParse({ ...base, englishLevel: "FLUENT" }).success).toBe(false);
    expect(createStudentSchema.safeParse({ ...base, name: "  " }).success).toBe(false);
    expect(createStudentSchema.safeParse({ ...base, grade: "" }).success).toBe(false);
    expect(createStudentSchema.safeParse({ ...base, school: "" }).success).toBe(false);
  });

  it("requires a student id on update", () => {
    expect(updateStudentSchema.safeParse(base).success).toBe(false);
    expect(updateStudentSchema.safeParse({ ...base, studentProfileId: "student-1" }).success).toBe(
      true,
    );
  });
});

describe("tutor validation", () => {
  it("validates new-account tutors", () => {
    const parsed = createTutorSchema.parse({
      accountMode: "new",
      displayName: "  Grace Lee ",
      email: " Grace@Example.com ",
      password: "strong-password-1",
      contactNumber: " 555-0100 ",
    });
    expect(parsed).toMatchObject({
      accountMode: "new",
      displayName: "Grace Lee",
      email: "grace@example.com",
      contactNumber: "555-0100",
    });

    expect(
      createTutorSchema.safeParse({
        accountMode: "new",
        displayName: "Grace",
        email: "bad-email",
        password: "short",
        contactNumber: "",
      }).success,
    ).toBe(false);
  });

  it("validates linked-account tutors", () => {
    expect(
      createTutorSchema.safeParse({
        accountMode: "existing",
        userId: "user-1",
        contactNumber: "555-0100",
      }).success,
    ).toBe(true);

    expect(
      createTutorSchema.safeParse({
        accountMode: "existing",
        userId: "",
        contactNumber: "555-0100",
      }).success,
    ).toBe(false);

    expect(createTutorSchema.safeParse({ accountMode: "other" }).success).toBe(false);
  });

  it("requires tutor id, name and contact on update", () => {
    expect(
      updateTutorSchema.safeParse({
        tutorProfileId: "tutor-1",
        displayName: "Grace",
        contactNumber: "555-0100",
      }).success,
    ).toBe(true);

    expect(
      updateTutorSchema.safeParse({
        tutorProfileId: "tutor-1",
        displayName: "",
        contactNumber: "",
      }).success,
    ).toBe(false);
  });
});
