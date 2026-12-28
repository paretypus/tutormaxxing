import { describe, expect, it } from "vitest";
import { ForbiddenError } from "@/src/shared/errors/app-error";
import {
  assertCanWriteAcademicYear,
  canAccessAcademicYear,
  type YearAccessActor,
} from "@/src/modules/academic-years/domain/policies";

const admin: YearAccessActor = { id: "admin-1", roles: ["ADMIN"] };
const tutor: YearAccessActor = { id: "tutor-1", roles: ["TUTOR"] };
const student: YearAccessActor = { id: "student-1", roles: ["STUDENT"] };
const dual: YearAccessActor = { id: "dual-1", roles: ["TUTOR", "STUDENT"] };

const none = { tutor: false, student: false };
const tutorOnly = { tutor: true, student: false };
const studentOnly = { tutor: false, student: true };
const both = { tutor: true, student: true };

describe("academic year access policies", () => {
  it("allows admins to access any year", () => {
    expect(canAccessAcademicYear(admin, none)).toBe(true);
  });

  it("scopes access by role and participation", () => {
    expect(canAccessAcademicYear(tutor, tutorOnly)).toBe(true);
    expect(canAccessAcademicYear(tutor, none)).toBe(false);
    expect(canAccessAcademicYear(tutor, studentOnly)).toBe(false);

    expect(canAccessAcademicYear(student, studentOnly)).toBe(true);
    expect(canAccessAcademicYear(student, none)).toBe(false);
    expect(canAccessAcademicYear(student, tutorOnly)).toBe(false);

    expect(canAccessAcademicYear(dual, tutorOnly)).toBe(true);
    expect(canAccessAcademicYear(dual, studentOnly)).toBe(true);
    expect(canAccessAcademicYear(dual, both)).toBe(true);
    expect(canAccessAcademicYear(dual, none)).toBe(false);
  });

  it("allows non-admin writes only in active years they participate in", () => {
    expect(() =>
      assertCanWriteAcademicYear(tutor, { id: "year-1", status: "ACTIVE" }, tutorOnly),
    ).not.toThrow();

    expect(() =>
      assertCanWriteAcademicYear(tutor, { id: "year-1", status: "DRAFT" }, tutorOnly),
    ).toThrowError(ForbiddenError);

    expect(() =>
      assertCanWriteAcademicYear(tutor, { id: "year-1", status: "ARCHIVED" }, tutorOnly),
    ).toThrowError(/read-only/);

    expect(() =>
      assertCanWriteAcademicYear(tutor, { id: "year-1", status: "ACTIVE" }, none),
    ).toThrowError(ForbiddenError);
  });

  it("allows admins to write to historical years", () => {
    expect(() =>
      assertCanWriteAcademicYear(admin, { id: "year-1", status: "ARCHIVED" }, none),
    ).not.toThrow();
    expect(() =>
      assertCanWriteAcademicYear(admin, { id: "year-1", status: "DRAFT" }, none),
    ).not.toThrow();
  });
});
