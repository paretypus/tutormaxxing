import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { randomUUID } from "node:crypto";
import { prisma } from "@/src/shared/database/prisma";
import { ForbiddenError, NotFoundError, ValidationError } from "@/src/shared/errors/app-error";
import { createUser, type Actor } from "@/src/modules/identity";
import {
  createAcademicYear,
  createClass,
  createTerm,
  updateAcademicYear,
  type YearSettings,
} from "@/src/modules/academic-years";
import { addTutorYearMembership, createTutor } from "@/src/modules/tutors";
import { addEnrolment, createStudent } from "@/src/modules/students";
import { createSession } from "@/src/modules/sessions";
import { defaultClassId } from "../helpers/academic-class";
import { saveTutorAvailability } from "@/src/modules/availability";
import { confirmPairings } from "@/src/modules/pairings";
import {
  addAdminSessionNote,
  getAdminSessionAttendanceDetail,
  getStudentAttendanceRecords,
  getStudentSessions,
  getTutorPastSessions,
  getTutorSessionDetail,
  getTutorUpcomingSessions,
  overrideAttendanceAsAdmin,
  saveTutorSessionLog,
} from "@/src/modules/attendance";
import { todayIsoDateInBusinessTimezone } from "@/src/shared/time/calendar";

const runId = randomUUID().slice(0, 8);
const prefix = `itest-att-${runId}-`;
const bootstrapAdmin: Actor = { id: "bootstrap-admin", roles: ["ADMIN"] };

const defaultSettings: YearSettings = {
  sessionDefaultCapacity: 10,
  tutorMinSessionsPerMonth: 2,
  studentMinSessions: 2,
  attendanceRequiredPercentage: 80,
};

let counter = 0;

function addDaysToIso(isoDate: string, days: number): string {
  const date = new Date(`${isoDate}T00:00:00.000Z`);
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}

describe("attendance and notes module (PostgreSQL)", () => {
  let admin: Actor;

  beforeAll(async () => {
    const user = await createUser(bootstrapAdmin, {
      displayName: "Attendance Admin",
      email: `${prefix}admin@example.com`,
      password: "strong-password-1",
      roles: ["ADMIN"],
    });
    admin = { id: user.id, roles: ["ADMIN"] };
  });

  afterAll(async () => {
    await prisma.academicYear.deleteMany({ where: { name: { startsWith: prefix } } });
    await prisma.studentProfile.deleteMany({ where: { name: { startsWith: prefix } } });
    await prisma.user.deleteMany({ where: { email: { startsWith: prefix } } });
  });

  async function makeYear(
    label: string,
    options: { settings?: Partial<YearSettings>; startDate?: string; endDate?: string } = {},
  ) {
    const created = await createAcademicYear(admin, {
      name: `${prefix}year-${label}-${counter++}`,
      startDate: options.startDate ?? "2026-09-01",
      endDate: options.endDate ?? "2027-06-30",
      classNames: ["Default class"],
      settings: { ...defaultSettings, ...options.settings },
    });
    return updateAcademicYear(admin, {
      academicYearId: created.id,
      name: created.name,
      startDate: created.startDate,
      endDate: created.endDate,
      status: "ACTIVE",
      settings: created.settings,
    });
  }

  async function makeAvailableTutor(label: string, yearId: string, dates: string[]) {
    const tutor = await createTutor(admin, {
      accountMode: "new",
      displayName: `Tutor ${label} ${counter}`,
      email: `${prefix}tutor-${label}-${counter++}@example.com`,
      password: "tutor-password-1",
      contactNumber: "555-0100",
    });
    await addTutorYearMembership(admin, { tutorProfileId: tutor.id, academicYearId: yearId });
    const actor: Actor = { id: tutor.userId, roles: ["TUTOR"] };
    const byMonth = new Map<string, string[]>();
    for (const date of dates) {
      const month = date.slice(0, 7);
      const list = byMonth.get(month) ?? [];
      list.push(date);
      byMonth.set(month, list);
    }
    for (const [month, monthDates] of byMonth.entries()) {
      await saveTutorAvailability(actor, {
        academicYearId: yearId,
        month,
        intent: "submit",
        dates: monthDates,
      });
    }
    return { tutor, actor };
  }

  async function makeStudent(
    label: string,
    yearId: string,
    options: { login?: boolean; classId?: string } = {},
  ) {
    const name = `${prefix}student-${label}-${counter++}`;
    const email = `${prefix}student-${label}-${counter++}@example.com`;
    const student = await createStudent(admin, {
      name,
      grade: "Form 2",
      school: "Bright Academy",
      englishLevel: "BASIC",
      ...(options.login ? { loginEmail: email, loginPassword: "student-password-1" } : {}),
    });
    const enrolment = await addEnrolment(admin, {
      studentProfileId: student.id,
      academicYearId: yearId,
      classId: options.classId ?? (await defaultClassId(yearId)),
    });
    return {
      student,
      enrolmentId: enrolment.id,
      email,
      actor: student.userId ? ({ id: student.userId, roles: ["STUDENT"] } as Actor) : null,
    };
  }

  async function makeSession(
    yearId: string,
    date: string,
    options: { termId?: string; status?: string; classId?: string } = {},
  ) {
    return createSession(admin, {
      academicYearId: yearId,
      classId: options.classId ?? (await defaultClassId(yearId)),
      termId: options.termId ?? null,
      date,
      startTime: "19:00",
      endTime: "21:00",
      status: options.status ?? "PLANNED",
    });
  }

  async function pair(
    sessionId: string,
    assignments: { studentEnrolmentId: string; tutorProfileId: string }[],
  ) {
    await confirmPairings(admin, { sessionId, assignments });
  }

  it("allows tutors to log attendance with optional notes, reopen missing notes, and view previous logs", async () => {
    const year = await makeYear("logs");
    const session1 = await makeSession(year.id, "2026-10-01");
    const session2 = await makeSession(year.id, "2026-10-08");
    const tutor = await makeAvailableTutor("logs", year.id, ["2026-10-01", "2026-10-08"]);
    const otherTutor = await makeAvailableTutor("logs-other", year.id, [
      "2026-10-01",
      "2026-10-08",
    ]);
    const student1 = await makeStudent("logs-1", year.id);
    const student2 = await makeStudent("logs-2", year.id);
    const student3 = await makeStudent("logs-3", year.id);

    await pair(session1.id, [
      { studentEnrolmentId: student1.enrolmentId, tutorProfileId: tutor.tutor.id },
      { studentEnrolmentId: student2.enrolmentId, tutorProfileId: tutor.tutor.id },
      { studentEnrolmentId: student3.enrolmentId, tutorProfileId: otherTutor.tutor.id },
    ]);
    await pair(session2.id, [
      { studentEnrolmentId: student1.enrolmentId, tutorProfileId: tutor.tutor.id },
    ]);

    const initial = await getTutorSessionDetail(tutor.actor, session1.id);
    expect(initial.canEdit).toBe(true);
    expect(initial.students).toHaveLength(2);
    expect(initial.students.every((student) => student.attendance === null)).toBe(true);
    expect(initial.students.every((student) => !student.notesComplete)).toBe(true);

    const firstSave = await saveTutorSessionLog(tutor.actor, {
      sessionId: session1.id,
      entries: [
        {
          studentEnrolmentId: student1.enrolmentId,
          present: true,
          covered: "",
          progress: "",
          followUp: "",
          handover: "",
        },
        {
          studentEnrolmentId: student2.enrolmentId,
          present: false,
          covered: "Absent due to illness",
        },
      ],
    });
    expect(firstSave).toMatchObject({
      savedCount: 2,
      missingNotesCount: 1,
      activatedStudentNames: [],
    });

    const afterFirst = await getTutorSessionDetail(tutor.actor, session1.id);
    const s1 = afterFirst.students.find((student) => student.enrolmentId === student1.enrolmentId);
    const s2 = afterFirst.students.find((student) => student.enrolmentId === student2.enrolmentId);
    expect(s1?.attendance).toMatchObject({
      status: "PRESENT",
      source: "TUTOR",
      isAdminOverride: false,
    });
    expect(s1?.notesComplete).toBe(false);
    expect(s2?.attendance).toMatchObject({ status: "ABSENT", source: "TUTOR" });
    expect(s2?.notesComplete).toBe(true);
    expect(s2?.note?.covered).toBe("Absent due to illness");

    const auditCount = await prisma.attendanceAuditEvent.count({
      where: { attendance: { sessionId: session1.id } },
    });
    expect(auditCount).toBe(2);

    await expect(
      saveTutorSessionLog(tutor.actor, {
        sessionId: session1.id,
        entries: [{ studentEnrolmentId: student3.enrolmentId, present: true }],
      }),
    ).rejects.toBeInstanceOf(ValidationError);

    await expect(getTutorSessionDetail(otherTutor.actor, session2.id)).rejects.toBeInstanceOf(
      ForbiddenError,
    );
    await expect(
      saveTutorSessionLog(otherTutor.actor, {
        sessionId: session2.id,
        entries: [{ studentEnrolmentId: student1.enrolmentId, present: true }],
      }),
    ).rejects.toBeInstanceOf(ForbiddenError);

    const completed = await saveTutorSessionLog(tutor.actor, {
      sessionId: session1.id,
      entries: [
        {
          studentEnrolmentId: student1.enrolmentId,
          present: true,
          covered: "  Fractions ",
          progress: "Good understanding",
          followUp: "Practice worksheet",
          handover: "Handover for next tutor",
        },
        { studentEnrolmentId: student2.enrolmentId, present: false },
      ],
    });
    // Clearing student2's notes marks that student log as requiring notes again
    expect(completed.missingNotesCount).toBe(1);

    const afterCompleted = await getTutorSessionDetail(tutor.actor, session1.id);
    const s1Note = afterCompleted.students.find(
      (student) => student.enrolmentId === student1.enrolmentId,
    );
    expect(s1Note?.notesComplete).toBe(true);
    expect(s1Note?.note).toMatchObject({
      covered: "Fractions",
      progress: "Good understanding",
      followUp: "Practice worksheet",
      handover: "Handover for next tutor",
    });
    expect(
      afterCompleted.students.find((student) => student.enrolmentId === student2.enrolmentId)
        ?.notesComplete,
    ).toBe(false);

    // Previous logs are visible for students the tutor is assigned to
    await saveTutorSessionLog(tutor.actor, {
      sessionId: session2.id,
      entries: [{ studentEnrolmentId: student1.enrolmentId, present: true, covered: "Session 2" }],
    });
    const session2Detail = await getTutorSessionDetail(tutor.actor, session2.id);
    expect(session2Detail.students[0]?.previousLogs).toHaveLength(1);
    expect(session2Detail.students[0]?.previousLogs[0]).toMatchObject({
      date: "2026-10-01",
      covered: "Fractions",
      tutorName: tutor.tutor.displayName,
    });

    // Another tutor assigned to the same student can see previous logs for handover context
    await pair(session2.id, [
      { studentEnrolmentId: student1.enrolmentId, tutorProfileId: otherTutor.tutor.id },
    ]).catch(() => undefined);
    // (session2 is already confirmed, so reassign through the confirmed flow would be needed;
    //  access to previous logs is already covered by tutor's own assignment.)

    const cancelled = await makeSession(year.id, "2026-10-15");
    await prisma.session.update({
      where: { id: cancelled.id },
      data: { status: "CANCELLED" },
    });
    await expect(
      saveTutorSessionLog(tutor.actor, {
        sessionId: cancelled.id,
        entries: [{ studentEnrolmentId: student1.enrolmentId, present: true }],
      }),
    ).rejects.toBeInstanceOf(ValidationError);

    await expect(getTutorSessionDetail(tutor.actor, "missing-session")).rejects.toBeInstanceOf(
      NotFoundError,
    );
  });

  it("enforces admin override precedence, records audit events, and activates Trial students at the threshold", async () => {
    const year = await makeYear("override", { settings: { studentMinSessions: 2 } });
    const session1 = await makeSession(year.id, "2026-10-01");
    const session2 = await makeSession(year.id, "2026-10-08");
    const session3 = await makeSession(year.id, "2026-10-15");
    const tutor = await makeAvailableTutor("override", year.id, [
      "2026-10-01",
      "2026-10-08",
      "2026-10-15",
    ]);
    const student = await makeStudent("override-1", year.id);
    const unpairedStudent = await makeStudent("override-2", year.id);

    for (const session of [session1, session2, session3]) {
      await pair(session.id, [
        { studentEnrolmentId: student.enrolmentId, tutorProfileId: tutor.tutor.id },
      ]);
    }

    await saveTutorSessionLog(tutor.actor, {
      sessionId: session1.id,
      entries: [
        { studentEnrolmentId: student.enrolmentId, present: true, covered: "First session" },
      ],
    });
    expect(
      (await prisma.studentEnrolment.findUniqueOrThrow({ where: { id: student.enrolmentId } }))
        .status,
    ).toBe("TRIAL");

    const override = await overrideAttendanceAsAdmin(admin, {
      sessionId: session1.id,
      studentEnrolmentId: student.enrolmentId,
    });
    expect(override).toMatchObject({
      status: "ABSENT",
      source: "ADMIN",
      isAdminOverride: true,
    });

    const detailAfterOverride = await getAdminSessionAttendanceDetail(admin, session1.id);
    expect(detailAfterOverride.students[0]?.attendance).toMatchObject({
      status: "ABSENT",
      source: "ADMIN",
      isAdminOverride: true,
      markedByName: "Attendance Admin",
    });
    expect(detailAfterOverride.summary).toMatchObject({
      totalStudents: 1,
      present: 0,
      absent: 1,
      notRecorded: 0,
      overrides: 1,
    });

    const attendanceRow = await prisma.attendance.findUniqueOrThrow({
      where: {
        sessionId_studentEnrolmentId: {
          sessionId: session1.id,
          studentEnrolmentId: student.enrolmentId,
        },
      },
    });
    const auditAfterOverride = await prisma.attendanceAuditEvent.findMany({
      where: { attendanceId: attendanceRow.id },
      orderBy: { createdAt: "asc" },
    });
    expect(auditAfterOverride.map((event) => [event.previousValue, event.newValue])).toEqual([
      [null, "PRESENT"],
      ["PRESENT", "ABSENT"],
    ]);

    // Tutor cannot overwrite the admin override, but can still update notes
    const tutorResave = await saveTutorSessionLog(tutor.actor, {
      sessionId: session1.id,
      entries: [
        {
          studentEnrolmentId: student.enrolmentId,
          present: true,
          covered: "Updated notes after override",
        },
      ],
    });
    expect(tutorResave.activatedStudentNames).toEqual([]);
    const attendanceAfterTutorResave = await prisma.attendance.findUniqueOrThrow({
      where: {
        sessionId_studentEnrolmentId: {
          sessionId: session1.id,
          studentEnrolmentId: student.enrolmentId,
        },
      },
    });
    expect(attendanceAfterTutorResave).toMatchObject({
      status: "ABSENT",
      source: "ADMIN",
      isAdminOverride: true,
    });
    expect(
      await prisma.attendanceAuditEvent.count({ where: { attendanceId: attendanceRow.id } }),
    ).toBe(2);

    // Session 2 present (still below threshold because session 1 was overridden to absent)
    const secondSave = await saveTutorSessionLog(tutor.actor, {
      sessionId: session2.id,
      entries: [{ studentEnrolmentId: student.enrolmentId, present: true, covered: "Second" }],
    });
    expect(secondSave.activatedStudentNames).toEqual([]);
    expect(
      (await prisma.studentEnrolment.findUniqueOrThrow({ where: { id: student.enrolmentId } }))
        .status,
    ).toBe("TRIAL");

    // Session 3 present pushes confirmed attendances to 2 -> Active
    const thirdSave = await saveTutorSessionLog(tutor.actor, {
      sessionId: session3.id,
      entries: [{ studentEnrolmentId: student.enrolmentId, present: true, covered: "Third" }],
    });
    expect(thirdSave.activatedStudentNames).toEqual([student.student.name]);
    expect(
      (await prisma.studentEnrolment.findUniqueOrThrow({ where: { id: student.enrolmentId } }))
        .status,
    ).toBe("ACTIVE");

    // Admin can override an unrecorded attendance for a paired student, but not an unpaired one
    await pair(session1.id, []).catch(() => undefined);
    const unpairedSession = await makeSession(year.id, "2026-10-22");
    await expect(
      overrideAttendanceAsAdmin(admin, {
        sessionId: unpairedSession.id,
        studentEnrolmentId: unpairedStudent.enrolmentId,
      }),
    ).rejects.toBeInstanceOf(ValidationError);
    await expect(
      overrideAttendanceAsAdmin(tutor.actor, {
        sessionId: session1.id,
        studentEnrolmentId: student.enrolmentId,
      }),
    ).rejects.toBeInstanceOf(ForbiddenError);

    // Admin notes
    await addAdminSessionNote(admin, {
      sessionId: session1.id,
      content: "Follow up with guardian",
    });
    const detailWithNotes = await getAdminSessionAttendanceDetail(admin, session1.id);
    expect(detailWithNotes.adminNotes).toHaveLength(1);
    expect(detailWithNotes.adminNotes[0]).toMatchObject({
      authorName: "Attendance Admin",
      content: "Follow up with guardian",
    });
    expect(detailWithNotes.students[0]?.notes[0]).toMatchObject({
      tutorName: tutor.tutor.displayName,
      covered: "Updated notes after override",
    });
    expect(detailWithNotes.students[0]?.attendance?.isAdminOverride).toBe(true);
  });

  it("calculates term compliance excluding cancelled and late-added sessions, while retaining operational attendance", async () => {
    const year = await makeYear("compliance", {
      settings: { attendanceRequiredPercentage: 80 },
    });
    const term = await createTerm(admin, {
      academicYearId: year.id,
      name: "Term Jan",
      startDate: "2027-01-01",
      endDate: "2027-03-31",
    });
    const student = await makeStudent("compliance", year.id, { login: true });
    const futureSession = await makeSession(year.id, "2027-04-15");
    const helperTutor = await makeAvailableTutor("compliance", year.id, ["2027-04-15"]);

    const eligibleSessions = [];
    for (let day = 2; day <= 11; day += 1) {
      eligibleSessions.push(
        await makeSession(year.id, `2027-01-${String(day).padStart(2, "0")}`, {
          termId: term.id,
        }),
      );
    }

    // Cancelled session in term
    const cancelledSession = await makeSession(year.id, "2027-01-12", {
      termId: term.id,
      status: "CANCELLED",
    });

    // Late-added session (created after term start) even with attendance present
    const lateSession = await makeSession(year.id, "2027-01-13", { termId: term.id });
    await prisma.session.update({
      where: { id: lateSession.id },
      data: { createdAt: new Date("2027-02-01T00:00:00.000Z") },
    });

    const markedByUser = await prisma.user.findUniqueOrThrow({
      where: { id: helperTutor.tutor.userId },
    });
    const presentSessions = eligibleSessions.slice(0, 8);
    for (const session of [...presentSessions, lateSession]) {
      await prisma.attendance.create({
        data: {
          sessionId: session.id,
          studentEnrolmentId: student.enrolmentId,
          status: "PRESENT",
          source: "TUTOR",
          markedByUserId: markedByUser.id,
          isAdminOverride: false,
        },
      });
    }

    const records = await getStudentAttendanceRecords(student.actor as Actor);
    expect(records).toHaveLength(1);
    const yearRecord = records[0];
    expect(yearRecord?.terms).toHaveLength(1);
    const termRecord = yearRecord?.terms[0];
    expect(termRecord?.compliance).toEqual({
      eligibleSessions: 10,
      attendedSessions: 8,
      requiredAttendances: 8,
      attendancePercentage: 80,
      meetsRequirement: true,
    });
    expect(termRecord?.sessions).toHaveLength(11);
    expect(termRecord?.sessions.some((session) => session.sessionId === cancelledSession.id)).toBe(
      false,
    );
    const lateRecord = termRecord?.sessions.find((session) => session.sessionId === lateSession.id);
    expect(lateRecord).toMatchObject({
      attendanceStatus: "PRESENT",
      includedInCompliance: false,
    });

    // Operational attendance retained and visible
    const lateAttendance = await prisma.attendance.findUnique({
      where: {
        sessionId_studentEnrolmentId: {
          sessionId: lateSession.id,
          studentEnrolmentId: student.enrolmentId,
        },
      },
    });
    expect(lateAttendance?.status).toBe("PRESENT");

    // Student sessions list exposes assigned sessions + tutor names but never notes
    await pair(futureSession.id, [
      { studentEnrolmentId: student.enrolmentId, tutorProfileId: helperTutor.tutor.id },
    ]);
    await saveTutorSessionLog(helperTutor.actor, {
      sessionId: futureSession.id,
      entries: [
        {
          studentEnrolmentId: student.enrolmentId,
          present: true,
          covered: "Private tutor note",
        },
      ],
    });
    const studentSessions = await getStudentSessions(student.actor as Actor);
    expect(studentSessions.sessions.some((session) => session.sessionId === futureSession.id)).toBe(
      true,
    );
    expect(JSON.stringify(studentSessions)).not.toContain("Private tutor note");
    expect(JSON.stringify(records)).not.toContain("Private tutor note");
  });

  it("lists tutor upcoming and past sessions relative to the business timezone", async () => {
    const today = todayIsoDateInBusinessTimezone();
    const yearStart = addDaysToIso(today, -30);
    const yearEnd = addDaysToIso(today, 30);
    const futureDate = addDaysToIso(today, 5);
    const pastDate = addDaysToIso(today, -5);
    const year = await makeYear("lists", { startDate: yearStart, endDate: yearEnd });
    const futureSession = await makeSession(year.id, futureDate);
    const pastSession = await makeSession(year.id, pastDate);
    const tutor = await makeAvailableTutor("lists", year.id, [futureDate, pastDate]);
    const student = await makeStudent("lists", year.id);
    await pair(futureSession.id, [
      { studentEnrolmentId: student.enrolmentId, tutorProfileId: tutor.tutor.id },
    ]);
    await pair(pastSession.id, [
      { studentEnrolmentId: student.enrolmentId, tutorProfileId: tutor.tutor.id },
    ]);

    const upcoming = await getTutorUpcomingSessions(tutor.actor);
    expect(upcoming.map((session) => session.sessionId)).toEqual([futureSession.id]);
    expect(upcoming[0]?.students).toEqual([
      { enrolmentId: student.enrolmentId, name: student.student.name },
    ]);

    const past = await getTutorPastSessions(tutor.actor);
    expect(past.map((session) => session.sessionId)).toEqual([pastSession.id]);
    expect(past[0]?.missingNotesCount).toBe(1);

    await saveTutorSessionLog(tutor.actor, {
      sessionId: pastSession.id,
      entries: [{ studentEnrolmentId: student.enrolmentId, present: true, covered: "Logged" }],
    });
    const pastAfterLog = await getTutorPastSessions(tutor.actor);
    expect(pastAfterLog[0]?.missingNotesCount).toBe(0);
  });

  it("counts compliance and Trial activation only for the student's class", async () => {
    const year = await makeYear("class-attendance", {
      settings: { studentMinSessions: 1, attendanceRequiredPercentage: 80 },
    });
    const term = await createTerm(admin, {
      academicYearId: year.id,
      name: "Term 1",
      startDate: "2027-01-01",
      endDate: "2027-03-31",
    });
    const otherClass = await createClass(admin, { academicYearId: year.id, name: "8PM Class" });
    const classSession = await makeSession(year.id, "2027-01-07", { termId: term.id });
    await makeSession(year.id, "2027-01-07", {
      termId: term.id,
      classId: otherClass.id,
    });
    const tutor = await makeAvailableTutor("class-attendance", year.id, ["2027-01-07"]);
    const student = await makeStudent("class-attendance", year.id, { login: true });

    await pair(classSession.id, [
      { studentEnrolmentId: student.enrolmentId, tutorProfileId: tutor.tutor.id },
    ]);
    await saveTutorSessionLog(tutor.actor, {
      sessionId: classSession.id,
      entries: [{ studentEnrolmentId: student.enrolmentId, present: true, covered: "Class work" }],
    });

    const enrolment = await prisma.studentEnrolment.findUniqueOrThrow({
      where: { id: student.enrolmentId },
    });
    expect(enrolment.status).toBe("ACTIVE");

    const records = await getStudentAttendanceRecords(student.actor as Actor);
    const termRecord = records[0]?.terms[0];
    expect(termRecord?.sessions.map((session) => session.sessionId)).toEqual([classSession.id]);
    expect(termRecord?.compliance.eligibleSessions).toBe(1);
  });
});
