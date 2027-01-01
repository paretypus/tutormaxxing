import { describe, expect, it } from "vitest";
import {
  createAcademicYearSchema,
  createTermSchema,
} from "@/src/modules/academic-years/validation/schemas";
import {
  createSessionSchema,
  parseSessionFilters,
  updateSessionSchema,
} from "@/src/modules/sessions/validation/schemas";

describe("academic-year validation", () => {
  it("applies default settings and validates the date order", () => {
    const parsed = createAcademicYearSchema.parse({
      name: " 2026–27 ",
      startDate: "2026-09-01",
      endDate: "2027-06-30",
      classNames: ["8PM Class"],
    });

    expect(parsed.name).toBe("2026–27");
    expect(parsed.settings).toEqual({
      sessionDefaultCapacity: 7,
      tutorMinSessionsPerMonth: 2,
      studentMinSessions: 2,
      attendanceRequiredPercentage: 80,
    });

    expect(
      createAcademicYearSchema.safeParse({
        name: "Bad",
        startDate: "2026-09-01",
        endDate: "2026-08-31",
        classNames: ["8PM Class"],
      }).success,
    ).toBe(false);
  });

  it("rejects blank or out-of-range numeric settings", () => {
    expect(
      createAcademicYearSchema.safeParse({
        name: "Bad settings",
        startDate: "2026-09-01",
        endDate: "2027-06-30",
        classNames: ["8PM Class"],
        settings: {
          sessionDefaultCapacity: "",
          tutorMinSessionsPerMonth: 2,
          studentMinSessions: 2,
          attendanceRequiredPercentage: 80,
        },
      }).success,
    ).toBe(false);

    expect(
      createAcademicYearSchema.safeParse({
        name: "Bad settings",
        startDate: "2026-09-01",
        endDate: "2027-06-30",
        classNames: ["8PM Class"],
        settings: {
          sessionDefaultCapacity: 7,
          tutorMinSessionsPerMonth: 2,
          studentMinSessions: 2,
          attendanceRequiredPercentage: 120,
        },
      }).success,
    ).toBe(false);
  });

  it("validates term dates and requires a name", () => {
    expect(
      createTermSchema.safeParse({
        academicYearId: "year-1",
        name: "Term 1",
        startDate: "2026-09-01",
        endDate: "2026-12-31",
      }).success,
    ).toBe(true);

    expect(
      createTermSchema.safeParse({
        academicYearId: "year-1",
        name: " ",
        startDate: "2026-09-01",
        endDate: "2026-12-31",
      }).success,
    ).toBe(false);

    expect(
      createTermSchema.safeParse({
        academicYearId: "year-1",
        name: "Term 1",
        startDate: "2026-12-31",
        endDate: "2026-09-01",
      }).success,
    ).toBe(false);
  });
});

describe("session validation", () => {
  const base = {
    academicYearId: "year-1",
    classId: "class-1",
    termId: "",
    date: "2026-10-08",
    startTime: "19:00",
    endTime: "21:00",
    status: "PLANNED",
  };

  it("treats blank term as null and blank capacity as optional on create", () => {
    const parsed = createSessionSchema.parse({ ...base, capacity: "" });
    expect(parsed.termId).toBeNull();
    expect(parsed.capacity).toBeUndefined();
    expect(parsed.status).toBe("PLANNED");
  });

  it("rejects end time not after start time", () => {
    const result = createSessionSchema.safeParse({ ...base, endTime: "19:00" });
    expect(result.success).toBe(false);
    if (!result.success) {
      expect(result.error.flatten().fieldErrors.endTime?.[0]).toMatch(/after/);
    }
  });

  it("requires a capacity on update", () => {
    expect(
      updateSessionSchema.safeParse({
        sessionId: "session-1",
        classId: "class-1",
        termId: null,
        date: "2026-10-08",
        startTime: "19:00",
        endTime: "21:00",
        capacity: "",
        status: "PLANNED",
      }).success,
    ).toBe(false);
  });

  it("parses filters and drops invalid values", () => {
    expect(
      parseSessionFilters({
        academicYearId: "year-1",
        status: "OPEN",
        fromDate: "2026-10-01",
        toDate: "2026-10-31",
      }),
    ).toEqual({
      academicYearId: "year-1",
      status: "OPEN",
      fromDate: "2026-10-01",
      toDate: "2026-10-31",
    });

    expect(parseSessionFilters({ status: "BOGUS" })).toEqual({});
  });

  it("requires at least one class when creating an academic year", () => {
    expect(
      createAcademicYearSchema.safeParse({
        name: "2026–27",
        startDate: "2026-09-01",
        endDate: "2027-06-30",
      }).success,
    ).toBe(false);
  });
});
