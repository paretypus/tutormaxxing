import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { randomUUID } from "node:crypto";
import { prisma } from "@/src/shared/database/prisma";
import { ConflictError, ForbiddenError, ValidationError } from "@/src/shared/errors/app-error";
import type { Actor } from "@/src/modules/identity";
import {
  assertCanWriteAcademicYear,
  createAcademicYear,
  createClass,
  createTerm,
  deleteClass,
  deleteTerm,
  getAcademicYear,
  listClasses,
  getUserYearParticipation,
  listAcademicYears,
  listTerms,
  updateAcademicYear,
  type YearSettings,
} from "@/src/modules/academic-years";
import { createSession, getSession, listSessions, updateSession } from "@/src/modules/sessions";
import { defaultClassId } from "../helpers/academic-class";
import {
  addTutorYearMembership,
  createTutor,
  removeTutorYearMembership,
} from "@/src/modules/tutors";
import { addEnrolment, createStudent, discontinueEnrolment } from "@/src/modules/students";

const runId = randomUUID().slice(0, 8);
const prefix = `itest-${runId}-`;
const admin: Actor = { id: "itest-admin-actor", roles: ["ADMIN"] };
const tutorActor: Actor = { id: "itest-tutor-actor", roles: ["TUTOR"] };

const defaultSettings: YearSettings = {
  sessionDefaultCapacity: 7,
  tutorMinSessionsPerMonth: 2,
  studentMinSessions: 2,
  attendanceRequiredPercentage: 80,
};

let yearCounter = 0;

async function makeYear(
  label: string,
  overrides: { startDate?: string; endDate?: string; settings?: YearSettings } = {},
) {
  const suffix = `${label}-${yearCounter++}`;
  return createAcademicYear(admin, {
    name: `${prefix}${suffix}`,
    startDate: overrides.startDate ?? "2026-01-01",
    endDate: overrides.endDate ?? "2026-12-31",
    classNames: ["Default class"],
    ...(overrides.settings ? { settings: overrides.settings } : {}),
  });
}

async function setActive(yearId: string) {
  const year = await getAcademicYear(admin, yearId);
  return updateAcademicYear(admin, {
    academicYearId: year.id,
    name: year.name,
    startDate: year.startDate,
    endDate: year.endDate,
    status: "ACTIVE",
    settings: year.settings,
  });
}

describe("academic years, terms, sessions and memberships (PostgreSQL)", () => {
  beforeAll(async () => {
    for (const code of ["ADMIN", "TUTOR", "STUDENT"]) {
      await prisma.role.upsert({ where: { code }, update: {}, create: { code } });
    }
  });

  afterAll(async () => {
    await prisma.academicYear.deleteMany({ where: { name: { startsWith: prefix } } });
    await prisma.studentProfile.deleteMany({
      where: { user: { is: { email: { startsWith: prefix } } } },
    });
    await prisma.user.deleteMany({ where: { email: { startsWith: prefix } } });
  });

  it("creates an academic year with default settings and rejects duplicates", async () => {
    const year = await createAcademicYear(admin, {
      name: `${prefix}defaults`,
      startDate: "2026-09-01",
      endDate: "2027-06-30",
      classNames: ["7PM Class", "8PM Class"],
    });

    expect(year.settings).toEqual(defaultSettings);
    expect(year.startDate).toBe("2026-09-01");
    expect(year.endDate).toBe("2027-06-30");
    expect(year.status).toBe("DRAFT");
    expect(year.timezone).toBe("Asia/Hong_Kong");
    expect((await listClasses(admin, year.id)).map((academicClass) => academicClass.name)).toEqual([
      "7PM Class",
      "8PM Class",
    ]);

    await expect(
      createAcademicYear(admin, {
        name: `${prefix}defaults`,
        startDate: "2026-09-01",
        endDate: "2027-06-30",
        classNames: ["Default class"],
      }),
    ).rejects.toBeInstanceOf(ConflictError);
  });

  it("validates input and forbids non-admin creation", async () => {
    await expect(
      createAcademicYear(tutorActor, {
        name: `${prefix}forbidden`,
        startDate: "2026-09-01",
        endDate: "2027-06-30",
        classNames: ["Default class"],
      }),
    ).rejects.toBeInstanceOf(ForbiddenError);

    await expect(
      createAcademicYear(admin, {
        name: `${prefix}bad-dates`,
        startDate: "2026-09-01",
        endDate: "2026-08-01",
        classNames: ["Default class"],
      }),
    ).rejects.toBeInstanceOf(ValidationError);

    await expect(
      createAcademicYear(admin, {
        name: `${prefix}bad-settings`,
        startDate: "2026-09-01",
        endDate: "2027-01-01",
        classNames: ["Default class"],
        settings: { ...defaultSettings, sessionDefaultCapacity: 0 },
      }),
    ).rejects.toBeInstanceOf(ValidationError);
  });

  it("updates settings and status and blocks shrinking dates around existing sessions", async () => {
    const year = await makeYear("update");
    const updated = await updateAcademicYear(admin, {
      academicYearId: year.id,
      name: year.name,
      startDate: year.startDate,
      endDate: year.endDate,
      status: "ACTIVE",
      settings: {
        sessionDefaultCapacity: 5,
        tutorMinSessionsPerMonth: 3,
        studentMinSessions: 4,
        attendanceRequiredPercentage: 85,
      },
    });

    expect(updated.settings.sessionDefaultCapacity).toBe(5);
    expect(updated.status).toBe("ACTIVE");

    await createSession(admin, {
      academicYearId: year.id,
      classId: await defaultClassId(year.id),
      termId: null,
      date: "2026-02-15",
      startTime: "19:00",
      endTime: "21:00",
      status: "PLANNED",
    });

    await expect(
      updateAcademicYear(admin, {
        academicYearId: year.id,
        name: year.name,
        startDate: "2026-03-01",
        endDate: year.endDate,
        status: "ACTIVE",
        settings: updated.settings,
      }),
    ).rejects.toBeInstanceOf(ValidationError);
  });

  it("configures terms within the year without overlaps or referenced deletes", async () => {
    const year = await makeYear("terms", { startDate: "2026-09-01", endDate: "2027-06-30" });

    const term1 = await createTerm(admin, {
      academicYearId: year.id,
      name: "Term 1",
      startDate: "2026-09-01",
      endDate: "2026-12-31",
    });
    expect(term1.startDate).toBe("2026-09-01");

    await expect(
      createTerm(admin, {
        academicYearId: year.id,
        name: "Overlap",
        startDate: "2026-12-15",
        endDate: "2027-03-31",
      }),
    ).rejects.toBeInstanceOf(ValidationError);

    await expect(
      createTerm(admin, {
        academicYearId: year.id,
        name: "Outside",
        startDate: "2027-05-01",
        endDate: "2027-08-01",
      }),
    ).rejects.toBeInstanceOf(ValidationError);

    await expect(
      createTerm(admin, {
        academicYearId: year.id,
        name: "Term 1",
        startDate: "2027-01-01",
        endDate: "2027-02-01",
      }),
    ).rejects.toBeInstanceOf(ConflictError);

    const terms = await listTerms(admin, year.id);
    expect(terms.map((term) => term.name)).toContain("Term 1");

    const session = await createSession(admin, {
      academicYearId: year.id,
      classId: await defaultClassId(year.id),
      termId: term1.id,
      date: "2026-10-08",
      startTime: "19:00",
      endTime: "21:00",
      status: "PLANNED",
    });
    expect(session.termName).toBe("Term 1");

    await expect(deleteTerm(admin, { termId: term1.id })).rejects.toBeInstanceOf(ValidationError);

    const term2 = await createTerm(admin, {
      academicYearId: year.id,
      name: "Term 2",
      startDate: "2027-01-01",
      endDate: "2027-04-30",
    });
    await deleteTerm(admin, { termId: term2.id });
    expect((await listTerms(admin, year.id)).map((term) => term.id)).not.toContain(term2.id);
  });

  it("creates sessions on arbitrary dates with defaults and supports multiple sessions per date", async () => {
    const year = await makeYear("sessions", {
      startDate: "2026-09-01",
      endDate: "2027-06-30",
      settings: { ...defaultSettings, sessionDefaultCapacity: 5 },
    });

    const first = await createSession(admin, {
      academicYearId: year.id,
      classId: await defaultClassId(year.id),
      termId: "",
      date: "2026-10-08",
      startTime: "19:00",
      endTime: "21:00",
      capacity: "",
      status: "PLANNED",
    });
    const second = await createSession(admin, {
      academicYearId: year.id,
      classId: await defaultClassId(year.id),
      termId: null,
      date: "2026-10-08",
      startTime: "17:00",
      endTime: "18:30",
      capacity: 3,
      status: "OPEN",
    });

    expect(first.capacity).toBe(5);
    expect(first.termId).toBeNull();
    expect(first.date).toBe("2026-10-08");
    expect(second.capacity).toBe(3);

    const updated = await updateSession(admin, {
      sessionId: first.id,
      classId: first.classId,
      termId: null,
      date: "2026-10-08",
      startTime: "18:00",
      endTime: "20:00",
      capacity: 9,
      status: "COMPLETED",
    });
    expect(updated.capacity).toBe(9);
    expect(updated.status).toBe("COMPLETED");

    const list = await listSessions(admin, { academicYearId: year.id });
    expect(list.map((session) => session.id)).toEqual([second.id, first.id]);
  });

  it("validates session schedule rules and forbids non-admin mutations", async () => {
    const year = await makeYear("session-rules");
    const term = await createTerm(admin, {
      academicYearId: year.id,
      name: "Term A",
      startDate: "2026-02-01",
      endDate: "2026-03-31",
    });

    const base = {
      academicYearId: year.id,
      classId: await defaultClassId(year.id),
      termId: term.id,
      date: "2026-02-15",
      startTime: "19:00",
      endTime: "21:00",
      status: "PLANNED",
    };

    await expect(createSession(tutorActor, base)).rejects.toBeInstanceOf(ForbiddenError);
    await expect(createSession(admin, { ...base, date: "2027-01-01" })).rejects.toBeInstanceOf(
      ValidationError,
    );
    await expect(
      createSession(admin, { ...base, startTime: "21:00", endTime: "19:00" }),
    ).rejects.toBeInstanceOf(ValidationError);
    await expect(createSession(admin, { ...base, date: "2026-04-01" })).rejects.toBeInstanceOf(
      ValidationError,
    );

    const otherYear = await makeYear("other-year", {
      startDate: "2026-09-01",
      endDate: "2027-06-30",
    });
    const otherTerm = await createTerm(admin, {
      academicYearId: otherYear.id,
      name: "Other",
      startDate: "2026-09-01",
      endDate: "2026-12-31",
    });
    await expect(
      createSession(admin, { ...base, termId: otherTerm.id, date: "2026-10-01" }),
    ).rejects.toBeInstanceOf(ValidationError);
  });

  it("filters sessions by status and date range", async () => {
    const year = await makeYear("filters");
    await createSession(admin, {
      academicYearId: year.id,
      classId: await defaultClassId(year.id),
      termId: null,
      date: "2026-02-01",
      startTime: "19:00",
      endTime: "21:00",
      status: "OPEN",
    });
    await createSession(admin, {
      academicYearId: year.id,
      classId: await defaultClassId(year.id),
      termId: null,
      date: "2026-03-01",
      startTime: "19:00",
      endTime: "21:00",
      status: "CANCELLED",
    });

    const open = await listSessions(admin, { academicYearId: year.id, status: "OPEN" });
    expect(open).toHaveLength(1);

    const march = await listSessions(admin, {
      academicYearId: year.id,
      fromDate: "2026-02-15",
      toDate: "2026-03-31",
    });
    expect(march).toHaveLength(1);
    expect(march[0]?.date).toBe("2026-03-01");
  });

  it("scopes year and session access to participating tutors and enrolled students", async () => {
    const tutorAccount = await createTutor(admin, {
      accountMode: "new",
      displayName: "Scope Tutor",
      email: `${prefix}scope-tutor@example.com`,
      password: "strong-password-1",
      contactNumber: "555-0100",
    });
    const student = await createStudent(admin, {
      name: "Scope Student",
      grade: "Form 2",
      school: "Test School",
      englishLevel: "BASIC",
      loginEmail: `${prefix}scope-student@example.com`,
      loginPassword: "strong-password-1",
    });

    const scopeTutor: Actor = { id: tutorAccount.userId, roles: ["TUTOR"] };
    const scopeStudent: Actor = { id: student.userId ?? "", roles: ["STUDENT"] };

    const yearWith = await makeYear("scope-with");
    const yearWithout = await makeYear("scope-without");
    await setActive(yearWith.id);

    const tutorMembership = await addTutorYearMembership(admin, {
      tutorProfileId: tutorAccount.id,
      academicYearId: yearWith.id,
    });
    const enrolment = await addEnrolment(admin, {
      studentProfileId: student.id,
      academicYearId: yearWith.id,
      classId: await defaultClassId(yearWith.id),
    });
    expect(tutorMembership.status).toBe("ACTIVE");
    expect(enrolment.status).toBe("TRIAL");

    expect(await getUserYearParticipation(scopeTutor.id, yearWith.id)).toEqual({
      tutor: true,
      student: false,
    });
    expect(await getUserYearParticipation(scopeStudent.id, yearWith.id)).toEqual({
      tutor: false,
      student: true,
    });

    const session = await createSession(admin, {
      academicYearId: yearWith.id,
      classId: await defaultClassId(yearWith.id),
      termId: null,
      date: "2026-05-01",
      startTime: "19:00",
      endTime: "21:00",
      status: "PLANNED",
    });

    expect((await listAcademicYears(scopeTutor)).map((year) => year.id)).toEqual([yearWith.id]);
    expect((await listAcademicYears(scopeStudent)).map((year) => year.id)).toEqual([yearWith.id]);
    expect((await listAcademicYears(admin)).map((year) => year.id)).toEqual(
      expect.arrayContaining([yearWith.id, yearWithout.id]),
    );

    expect((await getAcademicYear(scopeTutor, yearWith.id)).id).toBe(yearWith.id);
    await expect(getAcademicYear(scopeTutor, yearWithout.id)).rejects.toBeInstanceOf(
      ForbiddenError,
    );

    expect((await getSession(scopeStudent, session.id)).id).toBe(session.id);
    expect((await listSessions(scopeTutor)).some((item) => item.id === session.id)).toBe(true);

    const otherSession = await createSession(admin, {
      academicYearId: yearWithout.id,
      classId: await defaultClassId(yearWithout.id),
      termId: null,
      date: "2026-05-01",
      startTime: "19:00",
      endTime: "21:00",
      status: "PLANNED",
    });
    await expect(getSession(scopeTutor, otherSession.id)).rejects.toBeInstanceOf(ForbiddenError);

    await removeTutorYearMembership(admin, { membershipId: tutorMembership.id });
    expect(await getUserYearParticipation(scopeTutor.id, yearWith.id)).toEqual({
      tutor: false,
      student: false,
    });
    expect((await listAcademicYears(scopeTutor)).map((year) => year.id)).not.toContain(yearWith.id);
    await expect(getSession(scopeTutor, session.id)).rejects.toBeInstanceOf(ForbiddenError);

    const discontinued = await discontinueEnrolment(admin, { enrolmentId: enrolment.id });
    expect(discontinued.status).toBe("DISCONTINUED");
    expect((await listAcademicYears(scopeStudent)).map((year) => year.id)).toContain(yearWith.id);
  });

  it("rejects non-admin writes to non-active years while preserving read access", async () => {
    const tutor = await createTutor(admin, {
      accountMode: "new",
      displayName: "History Tutor",
      email: `${prefix}history-tutor@example.com`,
      password: "strong-password-1",
      contactNumber: "555-0101",
    });
    const historyTutor: Actor = { id: tutor.userId, roles: ["TUTOR"] };
    const year = await createAcademicYear(admin, {
      name: `${prefix}history`,
      startDate: "2025-01-01",
      endDate: "2025-12-31",
      classNames: ["Default class"],
    });
    await addTutorYearMembership(admin, {
      tutorProfileId: tutor.id,
      academicYearId: year.id,
    });

    const activeYear = await setActive(year.id);
    const participation = await getUserYearParticipation(tutor.userId, year.id);
    expect(participation).toEqual({ tutor: true, student: false });
    expect(() => assertCanWriteAcademicYear(historyTutor, activeYear, participation)).not.toThrow();

    const archivedYear = await updateAcademicYear(admin, {
      academicYearId: year.id,
      name: year.name,
      startDate: year.startDate,
      endDate: year.endDate,
      status: "ARCHIVED",
      settings: year.settings,
    });
    expect(() =>
      assertCanWriteAcademicYear(historyTutor, archivedYear, participation),
    ).toThrowError(ForbiddenError);
    expect(() =>
      assertCanWriteAcademicYear(admin, archivedYear, { tutor: false, student: false }),
    ).not.toThrow();
    expect((await getAcademicYear(historyTutor, year.id)).status).toBe("ARCHIVED");
  });

  it("manages classes and blocks deleting a class that still has sessions", async () => {
    const year = await makeYear("classes");
    const extra = await createClass(admin, { academicYearId: year.id, name: "8PM Class" });
    expect((await listClasses(admin, year.id)).map((academicClass) => academicClass.name)).toEqual([
      "8PM Class",
      "Default class",
    ]);

    await createSession(admin, {
      academicYearId: year.id,
      classId: extra.id,
      termId: null,
      date: "2026-04-02",
      startTime: "20:00",
      endTime: "21:00",
      status: "PLANNED",
    });
    await expect(deleteClass(admin, { classId: extra.id })).rejects.toBeInstanceOf(ValidationError);

    const unused = await createClass(admin, { academicYearId: year.id, name: "Spare class" });
    await deleteClass(admin, { classId: unused.id });
    expect((await listClasses(admin, year.id)).map((academicClass) => academicClass.id)).not.toContain(
      unused.id,
    );
  });
});
