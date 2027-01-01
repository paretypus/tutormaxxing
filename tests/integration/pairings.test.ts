import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { randomUUID } from "node:crypto";
import { prisma } from "@/src/shared/database/prisma";
import {
  ConflictError,
  ForbiddenError,
  NotFoundError,
  ValidationError,
} from "@/src/shared/errors/app-error";
import { createUser, type Actor } from "@/src/modules/identity";
import {
  createAcademicYear,
  createClass,
  updateAcademicYear,
  type YearSettings,
} from "@/src/modules/academic-years";
import { addTutorYearMembership, createTutor } from "@/src/modules/tutors";
import { addEnrolment, createStudent, discontinueEnrolment } from "@/src/modules/students";
import { createSession } from "@/src/modules/sessions";
import { defaultClassId } from "../helpers/academic-class";
import { saveTutorAvailability } from "@/src/modules/availability";
import {
  assignConfirmedPairing,
  confirmPairings,
  getPairingWorkspace,
  listPairingSessions,
  removeConfirmedPairing,
  savePairingDraft,
} from "@/src/modules/pairings";

const runId = randomUUID().slice(0, 8);
const prefix = `itest-p-${runId}-`;
const bootstrapAdmin: Actor = { id: "bootstrap-admin", roles: ["ADMIN"] };

const defaultSettings: YearSettings = {
  sessionDefaultCapacity: 2,
  tutorMinSessionsPerMonth: 2,
  studentMinSessions: 2,
  attendanceRequiredPercentage: 80,
};

let counter = 0;

interface TestAdmin extends Actor {
  displayName: string;
}

describe("pairings module (PostgreSQL)", () => {
  let admin: TestAdmin;

  beforeAll(async () => {
    const user = await createUser(bootstrapAdmin, {
      displayName: "Pairing Admin",
      email: `${prefix}admin@example.com`,
      password: "strong-password-1",
      roles: ["ADMIN"],
    });
    admin = { id: user.id, roles: ["ADMIN"], displayName: user.displayName };
  });

  afterAll(async () => {
    await prisma.academicYear.deleteMany({ where: { name: { startsWith: prefix } } });
    await prisma.studentProfile.deleteMany({ where: { name: { startsWith: prefix } } });
    await prisma.user.deleteMany({ where: { email: { startsWith: prefix } } });
  });

  async function makeYear(label: string, capacity = 2) {
    const created = await createAcademicYear(admin, {
      name: `${prefix}year-${label}-${counter++}`,
      startDate: "2026-09-01",
      endDate: "2027-06-30",
      classNames: ["Default class"],
      settings: { ...defaultSettings, sessionDefaultCapacity: capacity },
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

  async function makeTutor(label: string, yearId: string | null, availableDates: string[] = []) {
    const tutor = await createTutor(admin, {
      accountMode: "new",
      displayName: `Tutor ${label} ${counter}`,
      email: `${prefix}tutor-${label}-${counter++}@example.com`,
      password: "tutor-password-1",
      contactNumber: "555-0100",
    });
    if (yearId) {
      await addTutorYearMembership(admin, {
        tutorProfileId: tutor.id,
        academicYearId: yearId,
      });
    }
    const tutorActor: Actor = { id: tutor.userId, roles: ["TUTOR"] };
    if (yearId && availableDates.length > 0) {
      const month = (availableDates[0] ?? "").slice(0, 7);
      await saveTutorAvailability(tutorActor, {
        academicYearId: yearId,
        month,
        intent: "submit",
        dates: availableDates,
      });
    }
    return { tutor, actor: tutorActor };
  }

  async function makeStudent(
    label: string,
    yearId: string,
    options: { active?: boolean; classId?: string } = {},
  ) {
    const student = await createStudent(admin, {
      name: `${prefix}student-${label}-${counter++}`,
      grade: "Form 2",
      school: "Bright Academy",
      englishLevel: "BASIC",
    });
    const enrolment = await addEnrolment(admin, {
      studentProfileId: student.id,
      academicYearId: yearId,
      classId: options.classId ?? (await defaultClassId(yearId)),
    });
    if (options.active) {
      await prisma.studentEnrolment.update({
        where: { id: enrolment.id },
        data: { status: "ACTIVE" },
      });
    }
    return { student, enrolmentId: enrolment.id };
  }

  async function makeSession(
    yearId: string,
    date: string,
    options: {
      capacity?: number;
      startTime?: string;
      endTime?: string;
      status?: string;
      classId?: string;
    } = {},
  ) {
    return createSession(admin, {
      academicYearId: yearId,
      classId: options.classId ?? (await defaultClassId(yearId)),
      termId: null,
      date,
      startTime: options.startTime ?? "19:00",
      endTime: options.endTime ?? "21:00",
      capacity: options.capacity,
      status: options.status ?? "PLANNED",
    });
  }

  it("lists eligible students and available tutors for the session", async () => {
    const year = await makeYear("eligibility");
    const session = await makeSession(year.id, "2026-10-01");
    const sameDaySession = await makeSession(year.id, "2026-10-01", {
      startTime: "17:00",
      endTime: "18:30",
    });
    await makeSession(year.id, "2026-10-08");

    const availableTutor = await makeTutor("available", year.id, ["2026-10-01"]);
    const notAvailableTutor = await makeTutor("not-available", year.id, ["2026-10-08"]);
    const unsubmittedTutor = await makeTutor("unsubmitted", year.id);
    const outsiderTutor = await makeTutor("outsider", null);

    const studentTrial = await makeStudent("trial", year.id);
    const studentActive = await makeStudent("active", year.id, { active: true });
    const studentDiscontinued = await makeStudent("discontinued", year.id);
    await discontinueEnrolment(admin, { enrolmentId: studentDiscontinued.enrolmentId });

    const workspace = await getPairingWorkspace(admin, session.id);
    expect(workspace.session).toMatchObject({
      id: session.id,
      date: "2026-10-01",
      capacity: 2,
      academicYearId: year.id,
    });
    expect(workspace.tutors.map((tutor) => tutor.id)).toEqual([availableTutor.tutor.id]);
    expect(workspace.tutors[0]).toMatchObject({ currentStudentCount: 0, previousPairings: [] });
    expect(workspace.students.map((student) => student.enrolmentId).sort()).toEqual(
      [studentTrial.enrolmentId, studentActive.enrolmentId].sort(),
    );
    expect(workspace.assignments).toEqual([]);
    expect(workspace.isConfirmed).toBe(false);

    // A tutor available on a date is available for both sessions that day
    const sameDayWorkspace = await getPairingWorkspace(admin, sameDaySession.id);
    expect(sameDayWorkspace.tutors.map((tutor) => tutor.id)).toEqual([availableTutor.tutor.id]);

    const summary = (await listPairingSessions(admin)).find(
      (item) => item.sessionId === session.id,
    );
    expect(summary).toMatchObject({
      assignedCount: 0,
      pairingStatus: "NONE",
      capacity: 2,
    });

    await expect(getPairingWorkspace(availableTutor.actor, session.id)).rejects.toBeInstanceOf(
      ForbiddenError,
    );
    await expect(listPairingSessions(availableTutor.actor)).rejects.toBeInstanceOf(ForbiddenError);

    expect(notAvailableTutor.tutor.id).toBeTruthy();
    expect(unsubmittedTutor.tutor.id).toBeTruthy();
    expect(outsiderTutor.tutor.id).toBeTruthy();
  });

  it("saves and restores drafts and validates assignments", async () => {
    const year = await makeYear("drafts", 1);
    const otherYear = await makeYear("drafts-other");
    const session = await makeSession(year.id, "2026-10-01");
    await makeSession(year.id, "2026-10-08");
    const tutorA = await makeTutor("draft-a", year.id, ["2026-10-01"]);
    const tutorB = await makeTutor("draft-b", year.id, ["2026-10-08"]);
    const student1 = await makeStudent("draft-1", year.id);
    const student2 = await makeStudent("draft-2", year.id);
    const discontinued = await makeStudent("draft-discontinued", year.id);
    await discontinueEnrolment(admin, { enrolmentId: discontinued.enrolmentId });
    const otherYearStudent = await makeStudent("draft-other", otherYear.id);

    await expect(
      savePairingDraft(tutorA.actor, {
        sessionId: session.id,
        assignments: [
          { studentEnrolmentId: student1.enrolmentId, tutorProfileId: tutorA.tutor.id },
        ],
      }),
    ).rejects.toBeInstanceOf(ForbiddenError);

    await expect(
      savePairingDraft(admin, {
        sessionId: session.id,
        assignments: [
          { studentEnrolmentId: student1.enrolmentId, tutorProfileId: tutorA.tutor.id },
          { studentEnrolmentId: student2.enrolmentId, tutorProfileId: tutorA.tutor.id },
        ],
      }),
    ).rejects.toBeInstanceOf(ValidationError);

    await expect(
      savePairingDraft(admin, {
        sessionId: session.id,
        assignments: [
          { studentEnrolmentId: student1.enrolmentId, tutorProfileId: tutorB.tutor.id },
        ],
      }),
    ).rejects.toBeInstanceOf(ValidationError);

    await expect(
      savePairingDraft(admin, {
        sessionId: session.id,
        assignments: [
          { studentEnrolmentId: discontinued.enrolmentId, tutorProfileId: tutorA.tutor.id },
        ],
      }),
    ).rejects.toBeInstanceOf(ValidationError);

    await expect(
      savePairingDraft(admin, {
        sessionId: session.id,
        assignments: [
          { studentEnrolmentId: otherYearStudent.enrolmentId, tutorProfileId: tutorA.tutor.id },
        ],
      }),
    ).rejects.toBeInstanceOf(ValidationError);

    await expect(
      savePairingDraft(admin, {
        sessionId: session.id,
        assignments: [
          { studentEnrolmentId: student1.enrolmentId, tutorProfileId: tutorA.tutor.id },
          { studentEnrolmentId: student1.enrolmentId, tutorProfileId: tutorA.tutor.id },
        ],
      }),
    ).rejects.toBeInstanceOf(ValidationError);

    const saved = await savePairingDraft(admin, {
      sessionId: session.id,
      assignments: [{ studentEnrolmentId: student1.enrolmentId, tutorProfileId: tutorA.tutor.id }],
    });
    expect(saved.savedCount).toBe(1);

    const restored = await getPairingWorkspace(admin, session.id);
    expect(restored.assignments).toEqual([
      { studentEnrolmentId: student1.enrolmentId, tutorProfileId: tutorA.tutor.id },
    ]);
    expect(restored.isConfirmed).toBe(false);
    expect(
      (await listPairingSessions(admin)).find((item) => item.sessionId === session.id),
    ).toMatchObject({ assignedCount: 1, pairingStatus: "DRAFT" });

    await savePairingDraft(admin, { sessionId: session.id, assignments: [] });
    expect((await getPairingWorkspace(admin, session.id)).assignments).toEqual([]);

    const cancelled = await makeSession(year.id, "2026-10-15", { status: "CANCELLED" });
    await expect(
      savePairingDraft(admin, {
        sessionId: cancelled.id,
        assignments: [
          { studentEnrolmentId: student1.enrolmentId, tutorProfileId: tutorA.tutor.id },
        ],
      }),
    ).rejects.toBeInstanceOf(ValidationError);
  });

  it("confirms pairings, allows multiple students per tutor, and records confirmed-mode history", async () => {
    const year = await makeYear("confirm");
    const session = await makeSession(year.id, "2026-10-01");
    const session2 = await makeSession(year.id, "2026-10-08");
    await makeSession(year.id, "2026-10-15");
    const tutorA = await makeTutor("confirm-a", year.id, ["2026-10-01", "2026-10-08"]);
    const tutorB = await makeTutor("confirm-b", year.id, ["2026-10-01", "2026-10-08"]);
    const student1 = await makeStudent("confirm-1", year.id);
    const student2 = await makeStudent("confirm-2", year.id);
    const student3 = await makeStudent("confirm-3", year.id);

    await savePairingDraft(admin, {
      sessionId: session.id,
      assignments: [
        { studentEnrolmentId: student1.enrolmentId, tutorProfileId: tutorA.tutor.id },
        { studentEnrolmentId: student2.enrolmentId, tutorProfileId: tutorB.tutor.id },
      ],
    });
    const confirmed = await confirmPairings(admin, {
      sessionId: session.id,
      assignments: [
        { studentEnrolmentId: student1.enrolmentId, tutorProfileId: tutorA.tutor.id },
        { studentEnrolmentId: student2.enrolmentId, tutorProfileId: tutorB.tutor.id },
      ],
    });
    expect(confirmed.confirmedCount).toBe(2);

    const workspace = await getPairingWorkspace(admin, session.id);
    expect(workspace.isConfirmed).toBe(true);
    expect(workspace.assignments).toHaveLength(2);
    expect(workspace.history).toHaveLength(2);
    expect(workspace.history.every((item) => item.action === "CONFIRMED")).toBe(true);
    expect(workspace.history.every((item) => item.actorName === "Pairing Admin")).toBe(true);
    expect(
      (await listPairingSessions(admin)).find((item) => item.sessionId === session.id),
    ).toMatchObject({ assignedCount: 2, pairingStatus: "CONFIRMED" });

    await expect(
      savePairingDraft(admin, { sessionId: session.id, assignments: [] }),
    ).rejects.toBeInstanceOf(ConflictError);
    await expect(
      confirmPairings(admin, {
        sessionId: session.id,
        assignments: [
          { studentEnrolmentId: student1.enrolmentId, tutorProfileId: tutorA.tutor.id },
        ],
      }),
    ).rejects.toBeInstanceOf(ConflictError);

    // Reassign a student to another tutor (capacity unchanged; multiple students per tutor allowed)
    const reassigned = await assignConfirmedPairing(admin, {
      sessionId: session.id,
      studentEnrolmentId: student1.enrolmentId,
      tutorProfileId: tutorB.tutor.id,
    });
    expect(reassigned.reassigned).toBe(true);

    const afterReassign = await getPairingWorkspace(admin, session.id);
    expect(
      afterReassign.assignments
        .map((item) => `${item.studentEnrolmentId}:${item.tutorProfileId}`)
        .sort(),
    ).toEqual(
      [
        `${student1.enrolmentId}:${tutorB.tutor.id}`,
        `${student2.enrolmentId}:${tutorB.tutor.id}`,
      ].sort(),
    );
    expect(
      afterReassign.tutors.find((tutor) => tutor.id === tutorB.tutor.id)?.currentStudentCount,
    ).toBe(2);
    expect(
      afterReassign.tutors.find((tutor) => tutor.id === tutorA.tutor.id)?.currentStudentCount,
    ).toBe(0);
    expect(afterReassign.history.map((item) => item.action).slice(0, 2)).toEqual([
      "ASSIGNED",
      "REMOVED",
    ]);

    await expect(
      assignConfirmedPairing(admin, {
        sessionId: session.id,
        studentEnrolmentId: student3.enrolmentId,
        tutorProfileId: tutorA.tutor.id,
      }),
    ).rejects.toBeInstanceOf(ValidationError);

    await expect(
      assignConfirmedPairing(admin, {
        sessionId: session.id,
        studentEnrolmentId: student1.enrolmentId,
        tutorProfileId: tutorB.tutor.id,
      }),
    ).rejects.toBeInstanceOf(ValidationError);

    await removeConfirmedPairing(admin, {
      sessionId: session.id,
      studentEnrolmentId: student2.enrolmentId,
    });
    const afterRemove = await getPairingWorkspace(admin, session.id);
    expect(afterRemove.assignments).toHaveLength(1);
    expect(afterRemove.history[0]?.action).toBe("REMOVED");

    await expect(
      removeConfirmedPairing(admin, {
        sessionId: session.id,
        studentEnrolmentId: student2.enrolmentId,
      }),
    ).rejects.toBeInstanceOf(NotFoundError);

    await assignConfirmedPairing(admin, {
      sessionId: session.id,
      studentEnrolmentId: student3.enrolmentId,
      tutorProfileId: tutorA.tutor.id,
    });
    expect((await getPairingWorkspace(admin, session.id)).assignments).toHaveLength(2);

    // Confirmation can still succeed with unassigned students present
    await confirmPairings(admin, {
      sessionId: session2.id,
      assignments: [{ studentEnrolmentId: student1.enrolmentId, tutorProfileId: tutorA.tutor.id }],
    });
    const workspace2 = await getPairingWorkspace(admin, session2.id);
    expect(workspace2.isConfirmed).toBe(true);
    expect(workspace2.students.filter((student) => student.currentTutorId === null)).toHaveLength(
      2,
    );

    const emptySession = await makeSession(year.id, "2026-10-22");
    await expect(
      confirmPairings(admin, { sessionId: emptySession.id, assignments: [] }),
    ).rejects.toBeInstanceOf(ValidationError);
  });

  it("prevents capacity being exceeded under concurrent confirmed assignments", async () => {
    const year = await makeYear("concurrency", 2);
    const session = await makeSession(year.id, "2026-10-01");
    const tutor = await makeTutor("concurrency-tutor", year.id, ["2026-10-01"]);
    const student1 = await makeStudent("concurrency-1", year.id);
    const student2 = await makeStudent("concurrency-2", year.id);
    const student3 = await makeStudent("concurrency-3", year.id);

    await confirmPairings(admin, {
      sessionId: session.id,
      assignments: [{ studentEnrolmentId: student1.enrolmentId, tutorProfileId: tutor.tutor.id }],
    });

    const results = await Promise.allSettled([
      assignConfirmedPairing(admin, {
        sessionId: session.id,
        studentEnrolmentId: student2.enrolmentId,
        tutorProfileId: tutor.tutor.id,
      }),
      assignConfirmedPairing(admin, {
        sessionId: session.id,
        studentEnrolmentId: student3.enrolmentId,
        tutorProfileId: tutor.tutor.id,
      }),
    ]);

    const fulfilled = results.filter((result) => result.status === "fulfilled");
    const rejected = results.filter((result) => result.status === "rejected");
    expect(fulfilled).toHaveLength(1);
    expect(rejected).toHaveLength(1);
    if (rejected[0]?.status === "rejected") {
      expect(rejected[0].reason).toBeInstanceOf(ValidationError);
    }

    const workspace = await getPairingWorkspace(admin, session.id);
    expect(workspace.assignments).toHaveLength(2);
    const activeCount = await prisma.sessionAssignment.count({
      where: { sessionId: session.id, status: "CONFIRMED" },
    });
    expect(activeCount).toBe(2);
  });

  it("shows previous pairing history for tutors and students", async () => {
    const year = await makeYear("history");
    const earlierSession = await makeSession(year.id, "2026-10-01");
    const laterSession = await makeSession(year.id, "2026-10-08");
    const tutor = await makeTutor("history-tutor", year.id, ["2026-10-01", "2026-10-08"]);
    const student = await makeStudent("history-student", year.id);

    await confirmPairings(admin, {
      sessionId: earlierSession.id,
      assignments: [{ studentEnrolmentId: student.enrolmentId, tutorProfileId: tutor.tutor.id }],
    });

    const laterWorkspace = await getPairingWorkspace(admin, laterSession.id);
    expect(
      laterWorkspace.tutors.find((item) => item.id === tutor.tutor.id)?.previousPairings,
    ).toEqual([{ studentName: student.student.name, sessionDate: "2026-10-01" }]);
    expect(
      laterWorkspace.students.find((item) => item.enrolmentId === student.enrolmentId)
        ?.previousTutors,
    ).toEqual([{ tutorName: tutor.tutor.displayName, sessionDate: "2026-10-01" }]);
  });

  it("filters pairing by class and rejects mismatched or same-day double pairing", async () => {
    const year = await makeYear("class-scope");
    const eveningClass = await createClass(admin, { academicYearId: year.id, name: "8PM Class" });
    const defaultSession = await makeSession(year.id, "2026-10-01");
    const eveningSession = await makeSession(year.id, "2026-10-01", {
      classId: eveningClass.id,
      startTime: "20:00",
      endTime: "21:00",
    });
    const tutor = await makeTutor("class-scope", year.id, ["2026-10-01"]);
    const defaultStudent = await makeStudent("default-class", year.id);
    const eveningStudent = await makeStudent("evening-class", year.id, {
      classId: eveningClass.id,
    });

    const workspace = await getPairingWorkspace(admin, eveningSession.id);
    expect(workspace.students.map((student) => student.enrolmentId)).toEqual([
      eveningStudent.enrolmentId,
    ]);
    expect(workspace.session.className).toBe("8PM Class");

    await expect(
      savePairingDraft(admin, {
        sessionId: eveningSession.id,
        assignments: [
          {
            studentEnrolmentId: defaultStudent.enrolmentId,
            tutorProfileId: tutor.tutor.id,
          },
        ],
      }),
    ).rejects.toBeInstanceOf(ValidationError);

    await savePairingDraft(admin, {
      sessionId: defaultSession.id,
      assignments: [
        {
          studentEnrolmentId: defaultStudent.enrolmentId,
          tutorProfileId: tutor.tutor.id,
        },
      ],
    });
    await expect(
      savePairingDraft(admin, {
        sessionId: eveningSession.id,
        assignments: [
          {
            studentEnrolmentId: defaultStudent.enrolmentId,
            tutorProfileId: tutor.tutor.id,
          },
        ],
      }),
    ).rejects.toBeInstanceOf(ValidationError);
  });
});
