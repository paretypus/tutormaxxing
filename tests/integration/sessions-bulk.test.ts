import { afterAll, describe, expect, it } from "vitest";
import { randomUUID } from "node:crypto";
import { prisma } from "@/src/shared/database/prisma";
import { ForbiddenError, NotFoundError, ValidationError } from "@/src/shared/errors/app-error";
import type { Actor } from "@/src/modules/identity";
import { createAcademicYear, createTerm, type YearSettings } from "@/src/modules/academic-years";
import { createSession, createSessionsBulk, listSessions } from "@/src/modules/sessions";
import { defaultClassId } from "../helpers/academic-class";

const runId = randomUUID().slice(0, 8);
const prefix = `itest-bulk-${runId}-`;
const admin: Actor = { id: "itest-bulk-admin", roles: ["ADMIN"] };
const tutor: Actor = { id: "itest-bulk-tutor", roles: ["TUTOR"] };

const defaultSettings: YearSettings = {
  sessionDefaultCapacity: 6,
  tutorMinSessionsPerMonth: 2,
  studentMinSessions: 2,
  attendanceRequiredPercentage: 80,
};

let counter = 0;

async function makeYear(label: string, startDate = "2026-09-01", endDate = "2027-06-30") {
  return createAcademicYear(admin, {
    name: `${prefix}${label}-${counter++}`,
    startDate,
    endDate,
    classNames: ["Default class"],
    settings: defaultSettings,
  });
}

describe("bulk session creation (PostgreSQL)", () => {
  afterAll(async () => {
    await prisma.academicYear.deleteMany({ where: { name: { startsWith: prefix } } });
  });

  it("creates weekly sessions across multiple time slots with year-default capacity", async () => {
    const year = await makeYear("weekly");
    const term = await createTerm(admin, {
      academicYearId: year.id,
      name: "Term 1",
      startDate: "2026-10-01",
      endDate: "2026-12-31",
    });

    const result = await createSessionsBulk(admin, {
      academicYearId: year.id,
      classId: await defaultClassId(year.id),
      termId: term.id,
      startDate: "2026-10-01",
      endDate: "2026-10-31",
      weekdays: ["4"],
      timeSlots: [
        { startTime: "17:00", endTime: "18:30" },
        { startTime: "19:00", endTime: "21:00" },
      ],
      capacity: "",
      status: "PLANNED",
    });

    expect(result.createdCount).toBe(10);
    const sessions = await listSessions(admin, { academicYearId: year.id });
    expect(sessions).toHaveLength(10);
    expect(Array.from(new Set(sessions.map((session) => session.date)))).toEqual([
      "2026-10-01",
      "2026-10-08",
      "2026-10-15",
      "2026-10-22",
      "2026-10-29",
    ]);
    for (const session of sessions) {
      expect(session.capacity).toBe(6);
      expect(session.termId).toBe(term.id);
      expect(session.status).toBe("PLANNED");
      expect(session.timezone).toBe("Asia/Hong_Kong");
    }
    const octFirst = sessions.filter((session) => session.date === "2026-10-01");
    expect(octFirst.map((session) => `${session.startTime}-${session.endTime}`)).toEqual([
      "17:00-18:30",
      "19:00-21:00",
    ]);
  });

  it("supports custom capacity, status, multiple weekdays and no term", async () => {
    const year = await makeYear("custom");
    const result = await createSessionsBulk(admin, {
      academicYearId: year.id,
      classId: await defaultClassId(year.id),
      termId: null,
      startDate: "2026-11-02",
      endDate: "2026-11-08",
      weekdays: ["1", "3", "5"],
      timeSlots: [{ startTime: "19:00", endTime: "21:00" }],
      capacity: "4",
      status: "OPEN",
    });

    expect(result.createdCount).toBe(3);
    const sessions = await listSessions(admin, { academicYearId: year.id });
    expect(sessions.map((session) => session.date)).toEqual([
      "2026-11-02",
      "2026-11-04",
      "2026-11-06",
    ]);
    expect(sessions.every((session) => session.capacity === 4)).toBe(true);
    expect(sessions.every((session) => session.status === "OPEN")).toBe(true);
    expect(sessions.every((session) => session.termId === null)).toBe(true);
  });

  it("validates date ranges, weekdays, terms, limits and authorization", async () => {
    const year = await makeYear("rules");
    const term = await createTerm(admin, {
      academicYearId: year.id,
      name: "Term 1",
      startDate: "2026-10-01",
      endDate: "2026-10-31",
    });
    const otherYear = await makeYear("other");
    const otherTerm = await createTerm(admin, {
      academicYearId: otherYear.id,
      name: "Other Term",
      startDate: "2026-10-01",
      endDate: "2026-12-31",
    });

    const base = {
      academicYearId: year.id,
      classId: await defaultClassId(year.id),
      termId: null,
      startDate: "2026-10-01",
      endDate: "2026-10-31",
      weekdays: ["4"],
      timeSlots: [{ startTime: "19:00", endTime: "21:00" }],
      capacity: "",
      status: "PLANNED",
    };

    await expect(
      createSessionsBulk(admin, { ...base, endDate: "2026-09-30" }),
    ).rejects.toBeInstanceOf(ValidationError);

    await expect(
      createSessionsBulk(admin, { ...base, startDate: "2027-07-01", endDate: "2027-07-31" }),
    ).rejects.toBeInstanceOf(ValidationError);

    await expect(
      createSessionsBulk(admin, {
        ...base,
        startDate: "2026-10-01",
        endDate: "2026-10-02",
        weekdays: ["0"],
      }),
    ).rejects.toBeInstanceOf(ValidationError);

    await expect(
      createSessionsBulk(admin, {
        ...base,
        termId: term.id,
        startDate: "2026-11-02",
        endDate: "2026-11-08",
      }),
    ).rejects.toBeInstanceOf(ValidationError);

    await expect(
      createSessionsBulk(admin, { ...base, termId: otherTerm.id }),
    ).rejects.toBeInstanceOf(ValidationError);

    await expect(createSessionsBulk(tutor, base)).rejects.toBeInstanceOf(ForbiddenError);
    await expect(
      createSessionsBulk(admin, { ...base, academicYearId: "missing-year" }),
    ).rejects.toBeInstanceOf(NotFoundError);

    await expect(
      createSessionsBulk(admin, {
        ...base,
        startDate: "2026-09-01",
        endDate: "2027-06-30",
        weekdays: ["0", "1", "2", "3", "4", "5", "6"],
      }),
    ).rejects.toBeInstanceOf(ValidationError);

    expect((await listSessions(admin, { academicYearId: year.id })).length).toBe(0);
    // Single-session creation still works alongside bulk creation
    await createSession(admin, {
      academicYearId: year.id,
      classId: await defaultClassId(year.id),
      termId: term.id,
      date: "2026-10-01",
      startTime: "19:00",
      endTime: "21:00",
      status: "PLANNED",
    });
    expect((await listSessions(admin, { academicYearId: year.id })).length).toBe(1);
  });
});
