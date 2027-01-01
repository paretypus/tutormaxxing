import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { randomUUID } from "node:crypto";
import { prisma } from "@/src/shared/database/prisma";
import { ConflictError, ForbiddenError, ValidationError } from "@/src/shared/errors/app-error";
import { createUser, type Actor } from "@/src/modules/identity";
import {
  createAcademicYear,
  updateAcademicYear,
  type YearSettings,
} from "@/src/modules/academic-years";
import { addTutorYearMembership, createTutor } from "@/src/modules/tutors";
import { addEnrolment, createStudent } from "@/src/modules/students";
import { createSession } from "@/src/modules/sessions";
import { defaultClassId } from "../helpers/academic-class";
import {
  getTutorAvailabilityCalendar,
  requestAvailabilityChange,
  saveTutorAvailability,
} from "@/src/modules/availability";
import { confirmPairings, getPairingWorkspace } from "@/src/modules/pairings";
import { getTutorSessionDetail, getTutorUpcomingSessions } from "@/src/modules/attendance";
import {
  createCancellationRequest,
  createRescheduleRequest,
  getSessionChangeHistory,
  getTutorChangeRequestContext,
  listAdminChangeRequests,
  listTutorChangeRequests,
  reviewChangeRequest,
  updateRiskFlagStatus,
} from "@/src/modules/change-requests";
import {
  businessDateTimeToUtc,
  dbDateToIsoDate,
  todayIsoDateInBusinessTimezone,
} from "@/src/shared/time/calendar";

const runId = randomUUID().slice(0, 8);
const prefix = `itest-cr-${runId}-`;
const bootstrapAdmin: Actor = { id: "bootstrap-admin", roles: ["ADMIN"] };

const defaultSettings: YearSettings = {
  sessionDefaultCapacity: 10,
  tutorMinSessionsPerMonth: 2,
  studentMinSessions: 2,
  attendanceRequiredPercentage: 80,
};

const today = todayIsoDateInBusinessTimezone();

function addDaysToIso(isoDate: string, days: number): string {
  const date = new Date(`${isoDate}T00:00:00.000Z`);
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}

function nextMonthDate(todayIso: string, dayOfMonth: number): string {
  const [year, month] = todayIso.split("-").map(Number);
  return new Date(Date.UTC(year ?? 2027, month ?? 1, dayOfMonth)).toISOString().slice(0, 10);
}

describe("change requests workflow (PostgreSQL)", () => {
  let admin: Actor;

  beforeAll(async () => {
    const user = await createUser(bootstrapAdmin, {
      displayName: "Change Admin",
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
    options: {
      settings?: Partial<YearSettings>;
      startDate?: string;
      endDate?: string;
      risk?: {
        riskShortNoticeHours?: number | null;
        riskRepeatedCount?: number | null;
        riskRepeatedWindowDays?: number | null;
      };
    } = {},
  ) {
    const created = await createAcademicYear(admin, {
      name: `${prefix}year-${label}-${randomUUID().slice(0, 6)}`,
      startDate: options.startDate ?? addDaysToIso(today, -10),
      endDate: options.endDate ?? addDaysToIso(nextMonthDate(today, 20), 30),
      classNames: ["Default class"],
      settings: { ...defaultSettings, ...options.settings },
    });
    const active = await updateAcademicYear(admin, {
      academicYearId: created.id,
      name: created.name,
      startDate: created.startDate,
      endDate: created.endDate,
      status: "ACTIVE",
      settings: created.settings,
    });
    if (options.risk) {
      await prisma.academicYearSettings.update({
        where: { academicYearId: active.id },
        data: options.risk,
      });
    }
    return active;
  }

  async function makeAvailableTutor(label: string, yearId: string, dates: string[]) {
    const tutor = await createTutor(admin, {
      accountMode: "new",
      displayName: `Tutor ${label} ${randomUUID().slice(0, 4)}`,
      email: `${prefix}tutor-${label}-${randomUUID().slice(0, 6)}@example.com`,
      password: "tutor-password-1",
      contactNumber: "555-0100",
    });
    await addTutorYearMembership(admin, { tutorProfileId: tutor.id, academicYearId: yearId });
    const actor: Actor = { id: tutor.userId, roles: ["TUTOR"] };
    const byMonth = new Map<string, string[]>();
    for (const date of dates) {
      const month = date.slice(0, 7);
      byMonth.set(month, [...(byMonth.get(month) ?? []), date]);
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

  async function makeStudent(label: string, yearId: string, login = false) {
    const name = `${prefix}student-${label}-${randomUUID().slice(0, 5)}`;
    const email = `${prefix}student-${label}-${randomUUID().slice(0, 6)}@example.com`;
    const student = await createStudent(admin, {
      name,
      grade: "Form 2",
      school: "Bright Academy",
      englishLevel: "BASIC",
      ...(login ? { loginEmail: email, loginPassword: "student-password-1" } : {}),
    });
    const enrolment = await addEnrolment(admin, {
      studentProfileId: student.id,
      academicYearId: yearId,
      classId: await defaultClassId(yearId),
    });
    return {
      student,
      enrolmentId: enrolment.id,
      actor: student.userId ? ({ id: student.userId, roles: ["STUDENT"] } as Actor) : null,
    };
  }

  async function makeSession(
    yearId: string,
    date: string,
    options: { startTime?: string; endTime?: string; termId?: string; status?: string } = {},
  ) {
    return createSession(admin, {
      academicYearId: yearId,
      classId: await defaultClassId(yearId),
      termId: options.termId ?? null,
      date,
      startTime: options.startTime ?? "19:00",
      endTime: options.endTime ?? "21:00",
      status: options.status ?? "PLANNED",
    });
  }

  async function pair(
    sessionId: string,
    assignments: { studentEnrolmentId: string; tutorProfileId: string }[],
  ) {
    await confirmPairings(admin, { sessionId, assignments });
  }

  it("handles reschedule validation, notice calculation, admin approval, rejection and history", async () => {
    const year = await makeYear("reschedule");
    const d1 = nextMonthDate(today, 10);
    const d2 = nextMonthDate(today, 11);
    const proposedDate1 = nextMonthDate(today, 20);
    const proposedDate2 = nextMonthDate(today, 22);
    const session1 = await makeSession(year.id, d1);
    const session2 = await makeSession(year.id, d2);
    const target1 = await makeSession(year.id, proposedDate1, {
      startTime: "18:00",
      endTime: "20:00",
    });
    const target2 = await makeSession(year.id, proposedDate2, {
      startTime: "17:00",
      endTime: "19:00",
    });
    const tutor = await makeAvailableTutor("reschedule", year.id, [d1, d2]);
    const otherTutor = await makeAvailableTutor("reschedule-other", year.id, [d1, d2]);
    const student = await makeStudent("reschedule", year.id, true);

    await pair(session1.id, [
      { studentEnrolmentId: student.enrolmentId, tutorProfileId: tutor.tutor.id },
    ]);
    await pair(session2.id, [
      { studentEnrolmentId: student.enrolmentId, tutorProfileId: tutor.tutor.id },
    ]);

    const context = await getTutorChangeRequestContext(tutor.actor, session1.id);
    expect(context.canRequest).toBe(true);
    expect(context.noticeMinutes).toBeGreaterThan(0);
    expect(context.commitmentWarning).toMatchObject({
      assignedSessionsAfter: 1,
      minimumSessions: 2,
      wouldFallBelowMinimum: true,
    });

    await expect(
      createRescheduleRequest(admin, {
        sessionId: session1.id,
        targetSessionId: target1.id,
        reason: "Admin has no tutor role",
      }),
    ).rejects.toBeInstanceOf(ForbiddenError);

    await expect(
      createRescheduleRequest(otherTutor.actor, {
        sessionId: session1.id,
        targetSessionId: target1.id,
        reason: "Not assigned",
      }),
    ).rejects.toBeInstanceOf(ForbiddenError);

    await expect(
      createRescheduleRequest(student.actor as Actor, {
        sessionId: session1.id,
        targetSessionId: target1.id,
        reason: "Student initiated slot swap",
      }),
    ).rejects.toBeInstanceOf(ForbiddenError);

    const invalidTargets = [
      { targetSessionId: session1.id, reason: "Current session" },
      { targetSessionId: session2.id, reason: "Tutor is available on that date" },
      { targetSessionId: "", reason: "Missing target" },
      { targetSessionId: target1.id, reason: "   " },
    ];
    for (const input of invalidTargets) {
      await expect(
        createRescheduleRequest(tutor.actor, { sessionId: session1.id, ...input }),
      ).rejects.toBeInstanceOf(ValidationError);
    }

    const before = new Date();
    const created = await createRescheduleRequest(tutor.actor, {
      sessionId: session1.id,
      targetSessionId: target1.id,
      reason: "Need to move earlier",
    });
    const after = new Date();

    const startUtc = businessDateTimeToUtc(d1, "19:00");
    const minNotice = Math.floor((startUtc.getTime() - after.getTime()) / 60000);
    const maxNotice = Math.floor((startUtc.getTime() - before.getTime()) / 60000);

    await expect(
      createRescheduleRequest(tutor.actor, {
        sessionId: session1.id,
        targetSessionId: target2.id,
        reason: "Duplicate pending",
      }),
    ).rejects.toBeInstanceOf(ConflictError);

    const tutorRequests = await listTutorChangeRequests(tutor.actor);
    const tutorRequest = tutorRequests.find((request) => request.id === created.id);
    expect(tutorRequest).toMatchObject({
      type: "RESCHEDULE",
      status: "PENDING",
      reason: "Need to move earlier",
      commitmentWarningTriggered: false,
    });
    expect(tutorRequest?.noticeMinutes ?? 0).toBeGreaterThanOrEqual(minNotice);
    expect(tutorRequest?.noticeMinutes ?? 0).toBeLessThanOrEqual(maxNotice);
    expect(tutorRequest?.session?.original).toMatchObject({
      date: d1,
      startTime: "19:00",
      endTime: "21:00",
    });
    expect(tutorRequest?.proposed).toEqual({
      date: proposedDate1,
      startTime: "18:00",
      endTime: "20:00",
    });
    expect(tutorRequest?.flags).toEqual([]);

    const adminQueue = await listAdminChangeRequests(admin);
    const queueItem = adminQueue.find((request) => request.id === created.id);
    expect(queueItem).toMatchObject({
      type: "RESCHEDULE",
      status: "PENDING",
      requestedBy: { id: tutor.tutor.userId },
      originalSessionSnapshot: { date: d1, startTime: "19:00", endTime: "21:00" },
      proposed: { date: proposedDate1, startTime: "18:00", endTime: "20:00" },
    });

    await expect(
      reviewChangeRequest(tutor.actor, {
        requestId: created.id,
        decision: "APPROVE",
      }),
    ).rejects.toBeInstanceOf(ForbiddenError);

    const approved = await reviewChangeRequest(admin, {
      requestId: created.id,
      decision: "APPROVE",
      adminNote: "Approved by ops",
    });
    expect(approved.status).toBe("APPROVED");

    const updatedSession = await prisma.session.findUniqueOrThrow({
      where: { id: session1.id },
    });
    expect(updatedSession).toMatchObject({
      startTime: "18:00",
      endTime: "20:00",
    });
    expect(dbDateToIsoDate(updatedSession.date)).toBe(proposedDate1);

    const storedRequest = await prisma.sessionChangeRequest.findUniqueOrThrow({
      where: { id: created.id },
      include: { riskFlags: true },
    });
    expect(storedRequest.status).toBe("APPROVED");
    expect(storedRequest.reviewedByUserId).toBe(admin.id);
    expect(storedRequest.reviewedAt).toBeInstanceOf(Date);
    expect(storedRequest.adminNote).toBe("Approved by ops");
    expect(storedRequest.originalSessionSnapshot).toMatchObject({ date: d1 });

    const history = await getSessionChangeHistory(admin, session1.id);
    expect(history).toHaveLength(1);
    expect(history[0]).toMatchObject({
      changeType: "RESCHEDULED",
      actorName: "Change Admin",
    });
    await expect(getSessionChangeHistory(tutor.actor, session1.id)).rejects.toBeInstanceOf(
      ForbiddenError,
    );

    await expect(
      reviewChangeRequest(admin, { requestId: created.id, decision: "REJECT" }),
    ).rejects.toBeInstanceOf(ConflictError);

    // Rejecting a reschedule leaves the official session unchanged
    const secondRequest = await createRescheduleRequest(tutor.actor, {
      sessionId: session2.id,
      targetSessionId: target2.id,
      reason: "Try another slot",
    });
    const rejected = await reviewChangeRequest(admin, {
      requestId: secondRequest.id,
      decision: "REJECT",
      adminNote: "Too short notice",
    });
    expect(rejected.status).toBe("REJECTED");
    const unchangedSession = await prisma.session.findUniqueOrThrow({
      where: { id: session2.id },
    });
    expect(dbDateToIsoDate(unchangedSession.date)).toBe(d2);
    expect(unchangedSession.startTime).toBe("19:00");
    const rejectedRequest = await prisma.sessionChangeRequest.findUniqueOrThrow({
      where: { id: secondRequest.id },
    });
    expect(rejectedRequest.status).toBe("REJECTED");
    expect(rejectedRequest.adminNote).toBe("Too short notice");
    expect(await prisma.sessionHistory.count({ where: { sessionId: session2.id } })).toBe(0);
  });

  it("requires the cancellation checkbox, warns below minimum without blocking, and updates session only after approval", async () => {
    const year = await makeYear("cancel");
    const d1 = nextMonthDate(today, 10);
    const d2 = nextMonthDate(today, 11);
    const d3 = nextMonthDate(today, 12);
    const session1 = await makeSession(year.id, d1);
    const session2 = await makeSession(year.id, d2);
    const session3 = await makeSession(year.id, d3);

    const tutor1 = await makeAvailableTutor("cancel-1", year.id, [d1, d2, d3]);
    const tutor2 = await makeAvailableTutor("cancel-2", year.id, [d1, d2, d3]);
    const student = await makeStudent("cancel", year.id, true);
    const student2 = await makeStudent("cancel-2", year.id);

    await pair(session1.id, [
      { studentEnrolmentId: student.enrolmentId, tutorProfileId: tutor1.tutor.id },
    ]);
    await pair(session2.id, [
      { studentEnrolmentId: student.enrolmentId, tutorProfileId: tutor1.tutor.id },
    ]);
    await pair(session3.id, [
      { studentEnrolmentId: student2.enrolmentId, tutorProfileId: tutor2.tutor.id },
    ]);

    await expect(
      createCancellationRequest(tutor1.actor, {
        sessionId: session1.id,
        reason: "Emergency",
        leadAgreementConfirmed: false,
      }),
    ).rejects.toBeInstanceOf(ValidationError);

    expect(await prisma.sessionChangeRequest.count({ where: { sessionId: session1.id } })).toBe(0);

    const cancelOne = await createCancellationRequest(tutor1.actor, {
      sessionId: session1.id,
      reason: "Emergency",
      leadAgreementConfirmed: true,
    });
    // tutor1 still has session2 in the month -> meets minimum of 2? only 1 remaining, so warning true
    expect(cancelOne.commitmentWarningTriggered).toBe(true);
    expect((await prisma.session.findUniqueOrThrow({ where: { id: session1.id } })).status).toBe(
      "PLANNED",
    );

    const cancelThree = await createCancellationRequest(tutor2.actor, {
      sessionId: session3.id,
      reason: "Personal",
      leadAgreementConfirmed: true,
    });
    expect(cancelThree.commitmentWarningTriggered).toBe(true);

    const queue = await listAdminChangeRequests(admin);
    const pendingCancel = queue.find((request) => request.id === cancelOne.id);
    expect(pendingCancel).toMatchObject({
      type: "CANCELLATION",
      status: "PENDING",
      leadAgreementConfirmed: true,
      commitmentWarningTriggered: true,
    });
    expect(pendingCancel?.recentRequests).toHaveLength(0);

    await expect(
      createCancellationRequest(student.actor as Actor, {
        sessionId: session2.id,
        reason: "Student cannot cancel",
        leadAgreementConfirmed: true,
      }),
    ).rejects.toBeInstanceOf(ForbiddenError);

    const approved = await reviewChangeRequest(admin, {
      requestId: cancelOne.id,
      decision: "APPROVE",
      adminNote: "Covered by lead",
    });
    expect(approved.status).toBe("APPROVED");

    const cancelledSession = await prisma.session.findUniqueOrThrow({
      where: { id: session1.id },
    });
    expect(cancelledSession.status).toBe("CANCELLED");
    const history = await getSessionChangeHistory(admin, session1.id);
    expect(history).toHaveLength(1);
    expect(history[0]?.changeType).toBe("CANCELLED");
    expect(
      await prisma.sessionAssignment.count({
        where: { sessionId: session1.id, status: "CONFIRMED" },
      }),
    ).toBe(1);

    // Rejecting another cancellation leaves the session unchanged
    const cancelTwo = await createCancellationRequest(tutor1.actor, {
      sessionId: session2.id,
      reason: "Second emergency",
      leadAgreementConfirmed: true,
    });
    const afterCancelOne = await listAdminChangeRequests(admin);
    const secondQueueItem = afterCancelOne.find((request) => request.id === cancelTwo.id);
    expect(secondQueueItem?.recentRequests).toHaveLength(1);
    await reviewChangeRequest(admin, {
      requestId: cancelTwo.id,
      decision: "REJECT",
      adminNote: "Please find cover",
    });
    expect((await prisma.session.findUniqueOrThrow({ where: { id: session2.id } })).status).toBe(
      "PLANNED",
    );
    expect(
      (await prisma.sessionChangeRequest.findUniqueOrThrow({ where: { id: cancelTwo.id } })).status,
    ).toBe("REJECTED");
  });

  it("routes submitted availability changes through admin approval and rejection", async () => {
    const year = await makeYear("availability");
    const d1 = nextMonthDate(today, 10);
    const d2 = nextMonthDate(today, 11);
    const d3 = nextMonthDate(today, 12);
    const session1 = await makeSession(year.id, d1);
    await makeSession(year.id, d2);
    await makeSession(year.id, d3);

    const tutor = await createTutor(admin, {
      accountMode: "new",
      displayName: `Tutor avail ${randomUUID().slice(0, 4)}`,
      email: `${prefix}tutor-avail-${randomUUID().slice(0, 6)}@example.com`,
      password: "tutor-password-1",
      contactNumber: "555-0100",
    });
    await addTutorYearMembership(admin, { tutorProfileId: tutor.id, academicYearId: year.id });
    const actor: Actor = { id: tutor.userId, roles: ["TUTOR"] };
    await saveTutorAvailability(actor, {
      academicYearId: year.id,
      month: d1.slice(0, 7),
      intent: "submit",
      dates: [d1, d2],
    });
    const student = await makeStudent("availability", year.id);
    await pair(session1.id, [
      { studentEnrolmentId: student.enrolmentId, tutorProfileId: tutor.id },
    ]);

    const removeRequest = await requestAvailabilityChange(actor, {
      academicYearId: year.id,
      date: d1,
      requestedAvailability: "false",
      leadAgreementConfirmed: true,
      reason: "Clash",
    });
    const rejectRequest = await requestAvailabilityChange(actor, {
      academicYearId: year.id,
      date: d2,
      requestedAvailability: "false",
      leadAgreementConfirmed: true,
      reason: "Another clash",
    });
    const addRequest = await requestAvailabilityChange(actor, {
      academicYearId: year.id,
      date: d3,
      requestedAvailability: "true",
      reason: "Now free",
    });

    const queue = await listAdminChangeRequests(admin);
    const yearQueue = queue.filter(
      (item) =>
        item.type === "AVAILABILITY_CHANGE" && item.availability?.academicYearId === year.id,
    );
    expect(yearQueue).toHaveLength(3);
    expect(yearQueue.find((item) => item.id === removeRequest.id)?.availability).toMatchObject({
      academicYearId: year.id,
      date: d1,
      requestedAvailability: false,
    });

    const approvedRemoval = await reviewChangeRequest(admin, {
      requestId: removeRequest.id,
      decision: "APPROVE",
    });
    expect(approvedRemoval.removedAssignments).toBe(1);
    await reviewChangeRequest(admin, {
      requestId: rejectRequest.id,
      decision: "REJECT",
      adminNote: "Keep availability",
    });
    await reviewChangeRequest(admin, { requestId: addRequest.id, decision: "APPROVE" });

    const calendar = await getTutorAvailabilityCalendar(actor, {
      academicYearId: year.id,
      month: d1.slice(0, 7),
    });
    const dayByDate = new Map(calendar.days.map((day) => [day.date, day]));
    expect(dayByDate.get(d1)?.selected).toBe(false);
    expect(dayByDate.get(d2)?.selected).toBe(true);
    expect(dayByDate.get(d3)?.selected).toBe(true);

    // Approving "mark unavailable" removes the tutor's confirmed assignment on that date
    const removedAssignment = await prisma.sessionAssignment.findFirst({
      where: {
        sessionId: session1.id,
        tutorProfileId: tutor.id,
        studentEnrolmentId: student.enrolmentId,
      },
    });
    expect(removedAssignment?.status).toBe("REMOVED");
    expect(
      await prisma.sessionAssignmentHistory.count({
        where: { sessionId: session1.id, action: "REMOVED", actorUserId: admin.id },
      }),
    ).toBe(1);
    expect((await getTutorUpcomingSessions(actor)).map((item) => item.sessionId)).not.toContain(
      session1.id,
    );
    await expect(getTutorSessionDetail(actor, session1.id)).rejects.toBeInstanceOf(ForbiddenError);
    const workspace = await getPairingWorkspace(admin, session1.id);
    expect(workspace.assignments).toEqual([]);
    expect(workspace.history.some((item) => item.action === "REMOVED")).toBe(true);
  });

  it("creates configurable short-notice and repeated-request risk flags and lets admins resolve them", async () => {
    const year = await makeYear("risk-config", {
      risk: {
        riskShortNoticeHours: 48,
        riskRepeatedCount: 2,
        riskRepeatedWindowDays: 30,
      },
    });
    const tomorrow = addDaysToIso(today, 1);
    const dayAfter = addDaysToIso(today, 2);
    const targetDate1 = nextMonthDate(today, 20);
    const targetDate2 = nextMonthDate(today, 21);
    const session1 = await makeSession(year.id, tomorrow);
    const session2 = await makeSession(year.id, dayAfter);
    const target1 = await makeSession(year.id, targetDate1);
    const target2 = await makeSession(year.id, targetDate2);
    const tutor = await makeAvailableTutor("risk", year.id, [tomorrow, dayAfter]);
    const student = await makeStudent("risk", year.id);
    await pair(session1.id, [
      { studentEnrolmentId: student.enrolmentId, tutorProfileId: tutor.tutor.id },
    ]);
    await pair(session2.id, [
      { studentEnrolmentId: student.enrolmentId, tutorProfileId: tutor.tutor.id },
    ]);

    const first = await createRescheduleRequest(tutor.actor, {
      sessionId: session1.id,
      targetSessionId: target1.id,
      reason: "First change",
    });
    const firstRequest = await prisma.sessionChangeRequest.findUniqueOrThrow({
      where: { id: first.id },
      include: { riskFlags: true },
    });
    expect(firstRequest.riskFlags.map((flag) => flag.ruleCode)).toContain("SHORT_NOTICE");
    expect(firstRequest.riskFlags.map((flag) => flag.ruleCode)).not.toContain(
      "REPEATED_RESCHEDULING",
    );
    const shortNoticeFlag = firstRequest.riskFlags.find((flag) => flag.ruleCode === "SHORT_NOTICE");
    expect(shortNoticeFlag?.status).toBe("OPEN");

    const second = await createRescheduleRequest(tutor.actor, {
      sessionId: session2.id,
      targetSessionId: target2.id,
      reason: "Second change",
    });
    const secondRequest = await prisma.sessionChangeRequest.findUniqueOrThrow({
      where: { id: second.id },
      include: { riskFlags: true },
    });
    expect(secondRequest.riskFlags.map((flag) => flag.ruleCode)).toContain("REPEATED_RESCHEDULING");

    await expect(
      updateRiskFlagStatus(tutor.actor, {
        flagId: shortNoticeFlag?.id ?? "",
        status: "REVIEWED",
      }),
    ).rejects.toBeInstanceOf(ForbiddenError);
    const reviewed = await updateRiskFlagStatus(admin, {
      flagId: shortNoticeFlag?.id ?? "",
      status: "REVIEWED",
    });
    expect(reviewed.status).toBe("REVIEWED");
    const flagAfterReview = await prisma.sessionChangeRiskFlag.findUniqueOrThrow({
      where: { id: shortNoticeFlag?.id ?? "" },
    });
    expect(flagAfterReview.reviewedByUserId).toBe(admin.id);
    expect(flagAfterReview.reviewedAt).toBeInstanceOf(Date);
    const resolved = await updateRiskFlagStatus(admin, {
      flagId: shortNoticeFlag?.id ?? "",
      status: "RESOLVED",
    });
    expect(resolved.status).toBe("RESOLVED");
  });

  it("flags reschedule slot conflicts with other assigned sessions and leaves thresholds disabled when unset", async () => {
    const year = await makeYear("risk-conflict");
    const d1 = nextMonthDate(today, 10);
    const d2 = nextMonthDate(today, 11);
    const d3 = nextMonthDate(today, 12);
    const sessionA = await makeSession(year.id, d1);
    const sessionB = await makeSession(year.id, d2);
    const sessionC = await makeSession(year.id, d3);
    const targetConflict = await makeSession(year.id, d1, {
      startTime: "20:00",
      endTime: "22:00",
    });
    const targetNoConflict = await makeSession(year.id, d1, {
      startTime: "17:00",
      endTime: "18:30",
    });
    const tutor = await makeAvailableTutor("conflict", year.id, [d1, d2, d3]);
    const student = await makeStudent("conflict", year.id);
    for (const session of [sessionA, sessionB, sessionC]) {
      await pair(session.id, [
        { studentEnrolmentId: student.enrolmentId, tutorProfileId: tutor.tutor.id },
      ]);
    }
    await prisma.tutorAvailability.updateMany({
      where: {
        date: new Date(`${d1}T00:00:00.000Z`),
        submission: { tutorProfileId: tutor.tutor.id, status: "SUBMITTED" },
      },
      data: { available: false },
    });

    const conflicting = await createRescheduleRequest(tutor.actor, {
      sessionId: sessionB.id,
      targetSessionId: targetConflict.id,
      reason: "Overlap with session A",
    });
    const conflictingRequest = await prisma.sessionChangeRequest.findUniqueOrThrow({
      where: { id: conflicting.id },
      include: { riskFlags: true },
    });
    expect(conflictingRequest.riskFlags.map((flag) => flag.ruleCode)).toEqual([
      "SCHEDULING_CONFLICT",
    ]);

    const nonConflicting = await createRescheduleRequest(tutor.actor, {
      sessionId: sessionC.id,
      targetSessionId: targetNoConflict.id,
      reason: "No overlap",
    });
    const nonConflictingRequest = await prisma.sessionChangeRequest.findUniqueOrThrow({
      where: { id: nonConflicting.id },
      include: { riskFlags: true },
    });
    expect(
      nonConflictingRequest.riskFlags.filter((flag) => flag.ruleCode === "SCHEDULING_CONFLICT"),
    ).toHaveLength(0);
    expect(
      nonConflictingRequest.riskFlags.filter((flag) => flag.ruleCode === "SHORT_NOTICE"),
    ).toHaveLength(0);
    expect(
      nonConflictingRequest.riskFlags.filter((flag) => flag.ruleCode === "REPEATED_RESCHEDULING"),
    ).toHaveLength(0);
  });
});
