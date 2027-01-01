import type { Prisma } from "@prisma/client";
import { prisma } from "@/src/shared/database/prisma";
import {
  ConflictError,
  ForbiddenError,
  NotFoundError,
  ValidationError,
} from "@/src/shared/errors/app-error";
import { zodFieldErrors } from "@/src/shared/validation/zod";
import { dbDateToIsoDate } from "@/src/shared/time/calendar";
import { hasRole, type Actor } from "@/src/modules/identity";
import type { SessionStatus } from "@/src/modules/sessions/domain/status";
import type { AcademicYearStatus } from "@/src/modules/academic-years/domain/status";
import type { EnglishLevel, StudentStatus } from "@/src/modules/students/domain/profile";
import type { AssignmentHistoryAction, SessionAssignmentStatus } from "../domain/status";
import {
  confirmPairingsSchema,
  confirmedAssignPairingSchema,
  removeConfirmedPairingSchema,
  saveDraftPairingsSchema,
  type PairingAssignmentInput,
} from "../validation/schemas";

export interface PairingAssignmentView {
  studentEnrolmentId: string;
  tutorProfileId: string;
}

export interface PairingTutorView {
  id: string;
  displayName: string;
  email: string;
  contactNumber: string;
  currentStudentCount: number;
  previousPairings: { studentName: string; sessionDate: string }[];
}

export interface PairingStudentView {
  enrolmentId: string;
  studentProfileId: string;
  name: string;
  grade: string;
  school: string;
  englishLevel: EnglishLevel;
  status: StudentStatus;
  currentTutorId: string | null;
  currentTutorName: string | null;
  previousTutors: { tutorName: string; sessionDate: string }[];
}

export interface PairingHistoryView {
  id: string;
  action: AssignmentHistoryAction;
  studentName: string;
  tutorName: string;
  actorName: string;
  createdAt: Date;
}

export interface PairingWorkspace {
  session: {
    id: string;
    date: string;
    startTime: string;
    endTime: string;
    capacity: number;
    status: SessionStatus;
    academicYearId: string;
    academicYearName: string;
    academicYearStatus: AcademicYearStatus;
    classId: string;
    className: string;
  };
  isConfirmed: boolean;
  assignments: PairingAssignmentView[];
  tutors: PairingTutorView[];
  students: PairingStudentView[];
  history: PairingHistoryView[];
}

export interface PairingSessionSummary {
  sessionId: string;
  date: string;
  startTime: string;
  endTime: string;
  status: SessionStatus;
  academicYearId: string;
  academicYearName: string;
  className: string;
  capacity: number;
  assignedCount: number;
  pairingStatus: "NONE" | "DRAFT" | "CONFIRMED";
}

function requireAdmin(actor: Actor): void {
  if (!hasRole(actor, "ADMIN")) {
    throw new ForbiddenError();
  }
}

type Db = Prisma.TransactionClient | typeof prisma;

async function lockSession(tx: Prisma.TransactionClient, sessionId: string): Promise<void> {
  await tx.$queryRaw`SELECT "id" FROM "sessions" WHERE "id" = ${sessionId} FOR UPDATE`;
}

async function loadSession(db: Db, sessionId: string) {
  const session = await db.session.findUnique({
    where: { id: sessionId },
    include: { academicYear: true, academicClass: { select: { name: true } } },
  });
  if (!session) {
    throw new NotFoundError("Session not found");
  }
  return session;
}

async function hasConfirmedAssignments(db: Db, sessionId: string): Promise<boolean> {
  const count = await db.sessionAssignment.count({
    where: { sessionId, status: { in: ["CONFIRMED", "REMOVED"] } },
  });
  return count > 0;
}

async function validatePairingAssignments(
  db: Db,
  session: { id: string; academicYearId: string; classId: string; date: Date; capacity: number },
  assignments: PairingAssignmentInput[],
): Promise<void> {
  if (assignments.length > session.capacity) {
    const message = `Session capacity is ${session.capacity} students. Remove ${
      assignments.length - session.capacity
    } pairing(s) before saving.`;
    throw new ValidationError(message, { assignments: [message] });
  }

  if (assignments.length === 0) {
    return;
  }

  const yearId = session.academicYearId;
  const studentIds = assignments.map((assignment) => assignment.studentEnrolmentId);
  const tutorIds = Array.from(new Set(assignments.map((assignment) => assignment.tutorProfileId)));

  const enrolments = await db.studentEnrolment.findMany({
    where: { id: { in: studentIds } },
    select: { id: true, academicYearId: true, classId: true, status: true },
  });
  const enrolmentById = new Map(enrolments.map((enrolment) => [enrolment.id, enrolment]));
  for (const assignment of assignments) {
    const enrolment = enrolmentById.get(assignment.studentEnrolmentId);
    if (!enrolment || enrolment.academicYearId !== yearId || enrolment.status === "DISCONTINUED") {
      const message = "Only actively enrolled students in this academic year can be paired";
      throw new ValidationError(message, { assignments: [message] });
    }
    if (enrolment.classId !== session.classId) {
      const message = "Students can only be paired with sessions in their assigned class";
      throw new ValidationError(message, { assignments: [message] });
    }
  }

  const sameDayAssignments = await db.sessionAssignment.findMany({
    where: {
      studentEnrolmentId: { in: studentIds },
      status: { in: ["DRAFT", "CONFIRMED"] },
      sessionId: { not: session.id },
      session: { date: session.date, status: { not: "CANCELLED" } },
    },
    select: { studentEnrolmentId: true },
  });
  if (sameDayAssignments.length > 0) {
    const message = "A student cannot be paired to more than one session on the same date";
    throw new ValidationError(message, { assignments: [message] });
  }

  const month = dbDateToIsoDate(session.date).slice(0, 7);
  const [memberships, availabilityRows] = await Promise.all([
    db.tutorYearMembership.findMany({
      where: {
        academicYearId: yearId,
        status: "ACTIVE",
        tutorProfileId: { in: tutorIds },
      },
      select: { tutorProfileId: true },
    }),
    db.tutorAvailability.findMany({
      where: {
        date: session.date,
        available: true,
        submission: {
          academicYearId: yearId,
          month,
          status: "SUBMITTED",
          tutorProfileId: { in: tutorIds },
        },
      },
      select: { submission: { select: { tutorProfileId: true } } },
    }),
  ]);

  const memberIds = new Set(memberships.map((membership) => membership.tutorProfileId));
  const availableIds = new Set(availabilityRows.map((row) => row.submission.tutorProfileId));
  if (tutorIds.some((tutorId) => !memberIds.has(tutorId) || !availableIds.has(tutorId))) {
    const message = "All assigned tutors must be available for this session";
    throw new ValidationError(message, { assignments: [message] });
  }
}

export async function listPairingSessions(
  actor: Actor,
  sessionIds?: string[],
): Promise<PairingSessionSummary[]> {
  requireAdmin(actor);

  const sessions = await prisma.session.findMany({
    where: sessionIds ? { id: { in: sessionIds } } : undefined,
    include: {
      academicYear: { select: { id: true, name: true } },
      academicClass: { select: { name: true } },
      assignments: { select: { status: true } },
    },
    orderBy: [{ date: "asc" }, { startTime: "asc" }],
  });

  return sessions.map((session) => {
    const activeStatuses: SessionAssignmentStatus[] = ["DRAFT", "CONFIRMED"];
    const activeCount = session.assignments.filter((assignment) =>
      activeStatuses.includes(assignment.status as SessionAssignmentStatus),
    ).length;
    const confirmed = session.assignments.some(
      (assignment) => assignment.status === "CONFIRMED" || assignment.status === "REMOVED",
    );
    const hasDraft = session.assignments.some((assignment) => assignment.status === "DRAFT");
    const pairingStatus: "NONE" | "DRAFT" | "CONFIRMED" = confirmed
      ? "CONFIRMED"
      : hasDraft
        ? "DRAFT"
        : "NONE";

    return {
      sessionId: session.id,
      date: dbDateToIsoDate(session.date),
      startTime: session.startTime,
      endTime: session.endTime,
      status: session.status as SessionStatus,
      academicYearId: session.academicYearId,
      academicYearName: session.academicYear.name,
      className: session.academicClass.name,
      capacity: session.capacity,
      assignedCount: activeCount,
      pairingStatus,
    };
  });
}

export async function getPairingWorkspace(
  actor: Actor,
  sessionId: string,
): Promise<PairingWorkspace> {
  requireAdmin(actor);

  const session = await prisma.session.findUnique({
    where: { id: sessionId },
    include: {
      academicYear: { select: { id: true, name: true, status: true } },
      academicClass: { select: { name: true } },
    },
  });
  if (!session) {
    throw new NotFoundError("Session not found");
  }

  const month = dbDateToIsoDate(session.date).slice(0, 7);

  const [activeAssignments, confirmedCount, tutorProfiles, enrolments, history] = await Promise.all(
    [
      prisma.sessionAssignment.findMany({
        where: { sessionId, status: { in: ["DRAFT", "CONFIRMED"] } },
        include: {
          studentEnrolment: {
            include: { studentProfile: { select: { name: true } } },
          },
          tutorProfile: { include: { user: { select: { displayName: true } } } },
        },
      }),
      prisma.sessionAssignment.count({
        where: { sessionId, status: { in: ["CONFIRMED", "REMOVED"] } },
      }),
      prisma.tutorProfile.findMany({
        where: {
          memberships: {
            some: { academicYearId: session.academicYearId, status: "ACTIVE" },
          },
          user: { accountStatus: "ACTIVE" },
          tutorAvailabilitySubmissions: {
            some: {
              academicYearId: session.academicYearId,
              month,
              status: "SUBMITTED",
              availabilities: { some: { date: session.date, available: true } },
            },
          },
        },
        include: { user: { select: { displayName: true, email: true } } },
        orderBy: { user: { displayName: "asc" } },
      }),
      prisma.studentEnrolment.findMany({
        where: {
          academicYearId: session.academicYearId,
          classId: session.classId,
          status: { in: ["TRIAL", "ACTIVE"] },
        },
        include: { studentProfile: true },
        orderBy: { studentProfile: { name: "asc" } },
      }),
      prisma.sessionAssignmentHistory.findMany({
        where: { sessionId },
        include: {
          actor: { select: { displayName: true } },
          studentEnrolment: {
            include: { studentProfile: { select: { name: true } } },
          },
          tutorProfile: { include: { user: { select: { displayName: true } } } },
        },
        orderBy: { createdAt: "desc" },
      }),
    ],
  );

  const tutorIds = tutorProfiles.map((tutor) => tutor.id);
  const enrolmentIds = enrolments.map((enrolment) => enrolment.id);

  const [tutorPrevious, studentPrevious] = await Promise.all([
    prisma.sessionAssignment.findMany({
      where: {
        tutorProfileId: { in: tutorIds },
        sessionId: { not: sessionId },
        status: { in: ["CONFIRMED", "REMOVED"] },
      },
      include: {
        session: { select: { date: true } },
        studentEnrolment: {
          include: { studentProfile: { select: { name: true } } },
        },
      },
      orderBy: { session: { date: "desc" } },
    }),
    prisma.sessionAssignment.findMany({
      where: {
        studentEnrolmentId: { in: enrolmentIds },
        sessionId: { not: sessionId },
        status: { in: ["CONFIRMED", "REMOVED"] },
      },
      include: {
        session: { select: { date: true } },
        tutorProfile: { include: { user: { select: { displayName: true } } } },
      },
      orderBy: { session: { date: "desc" } },
    }),
  ]);

  const assignments: PairingAssignmentView[] = activeAssignments.map((assignment) => ({
    studentEnrolmentId: assignment.studentEnrolmentId,
    tutorProfileId: assignment.tutorProfileId,
  }));

  const assignmentByStudent = new Map(
    activeAssignments.map((assignment) => [assignment.studentEnrolmentId, assignment]),
  );
  const tutorCounts = new Map<string, number>();
  for (const assignment of assignments) {
    tutorCounts.set(
      assignment.tutorProfileId,
      (tutorCounts.get(assignment.tutorProfileId) ?? 0) + 1,
    );
  }

  const previousByTutor = new Map<string, { studentName: string; sessionDate: string }[]>();
  for (const item of tutorPrevious) {
    const list = previousByTutor.get(item.tutorProfileId) ?? [];
    list.push({
      studentName: item.studentEnrolment.studentProfile.name,
      sessionDate: dbDateToIsoDate(item.session.date),
    });
    previousByTutor.set(item.tutorProfileId, list);
  }

  const previousByStudent = new Map<string, { tutorName: string; sessionDate: string }[]>();
  for (const item of studentPrevious) {
    const list = previousByStudent.get(item.studentEnrolmentId) ?? [];
    list.push({
      tutorName: item.tutorProfile.user.displayName,
      sessionDate: dbDateToIsoDate(item.session.date),
    });
    previousByStudent.set(item.studentEnrolmentId, list);
  }

  return {
    session: {
      id: session.id,
      date: dbDateToIsoDate(session.date),
      startTime: session.startTime,
      endTime: session.endTime,
      capacity: session.capacity,
      status: session.status as SessionStatus,
      academicYearId: session.academicYearId,
      academicYearName: session.academicYear.name,
      academicYearStatus: session.academicYear.status as AcademicYearStatus,
      classId: session.classId,
      className: session.academicClass.name,
    },
    isConfirmed: confirmedCount > 0,
    assignments,
    tutors: tutorProfiles.map((tutor) => ({
      id: tutor.id,
      displayName: tutor.user.displayName,
      email: tutor.user.email,
      contactNumber: tutor.contactNumber,
      currentStudentCount: tutorCounts.get(tutor.id) ?? 0,
      previousPairings: previousByTutor.get(tutor.id) ?? [],
    })),
    students: enrolments.map((enrolment) => {
      const current = assignmentByStudent.get(enrolment.id);
      return {
        enrolmentId: enrolment.id,
        studentProfileId: enrolment.studentProfileId,
        name: enrolment.studentProfile.name,
        grade: enrolment.studentProfile.grade,
        school: enrolment.studentProfile.school,
        englishLevel: enrolment.studentProfile.englishLevel as EnglishLevel,
        status: enrolment.status as StudentStatus,
        currentTutorId: current?.tutorProfileId ?? null,
        currentTutorName: current?.tutorProfile.user.displayName ?? null,
        previousTutors: previousByStudent.get(enrolment.id) ?? [],
      };
    }),
    history: history.map((item) => ({
      id: item.id,
      action: item.action as AssignmentHistoryAction,
      studentName: item.studentEnrolment.studentProfile.name,
      tutorName: item.tutorProfile.user.displayName,
      actorName: item.actor.displayName,
      createdAt: item.createdAt,
    })),
  };
}

export async function savePairingDraft(
  actor: Actor,
  input: unknown,
): Promise<{ savedCount: number }> {
  requireAdmin(actor);
  const parsed = saveDraftPairingsSchema.safeParse(input);
  if (!parsed.success) {
    throw new ValidationError("Invalid pairing draft", zodFieldErrors(parsed.error));
  }

  const { sessionId, assignments } = parsed.data;

  await prisma.$transaction(async (tx) => {
    await lockSession(tx, sessionId);
    const session = await loadSession(tx, sessionId);
    if (session.status === "CANCELLED") {
      throw new ValidationError("Cancelled sessions cannot be paired");
    }
    if (await hasConfirmedAssignments(tx, sessionId)) {
      throw new ConflictError(
        "Pairings for this session are already confirmed. Edit confirmed pairings directly.",
      );
    }

    await validatePairingAssignments(tx, session, assignments);

    await tx.sessionAssignment.deleteMany({ where: { sessionId, status: "DRAFT" } });
    if (assignments.length > 0) {
      await tx.sessionAssignment.createMany({
        data: assignments.map((assignment) => ({
          sessionId,
          tutorProfileId: assignment.tutorProfileId,
          studentEnrolmentId: assignment.studentEnrolmentId,
          status: "DRAFT",
          createdByUserId: actor.id,
        })),
      });
    }
  });

  return { savedCount: assignments.length };
}

export async function confirmPairings(
  actor: Actor,
  input: unknown,
): Promise<{ confirmedCount: number }> {
  requireAdmin(actor);
  const parsed = confirmPairingsSchema.safeParse(input);
  if (!parsed.success) {
    throw new ValidationError("Invalid pairings", zodFieldErrors(parsed.error));
  }

  const { sessionId, assignments } = parsed.data;
  if (assignments.length === 0) {
    const message = "Assign at least one student before confirming pairings";
    throw new ValidationError(message, { assignments: [message] });
  }

  await prisma.$transaction(async (tx) => {
    await lockSession(tx, sessionId);
    const session = await loadSession(tx, sessionId);
    if (session.status === "CANCELLED") {
      throw new ValidationError("Cancelled sessions cannot be paired");
    }
    if (await hasConfirmedAssignments(tx, sessionId)) {
      throw new ConflictError("Pairings for this session are already confirmed");
    }

    await validatePairingAssignments(tx, session, assignments);

    await tx.sessionAssignment.deleteMany({ where: { sessionId, status: "DRAFT" } });
    await tx.sessionAssignment.createMany({
      data: assignments.map((assignment) => ({
        sessionId,
        tutorProfileId: assignment.tutorProfileId,
        studentEnrolmentId: assignment.studentEnrolmentId,
        status: "CONFIRMED",
        createdByUserId: actor.id,
      })),
    });
    await tx.sessionAssignmentHistory.createMany({
      data: assignments.map((assignment) => ({
        sessionId,
        studentEnrolmentId: assignment.studentEnrolmentId,
        tutorProfileId: assignment.tutorProfileId,
        action: "CONFIRMED",
        actorUserId: actor.id,
      })),
    });
  });

  return { confirmedCount: assignments.length };
}

export async function assignConfirmedPairing(
  actor: Actor,
  input: unknown,
): Promise<{ studentEnrolmentId: string; tutorProfileId: string; reassigned: boolean }> {
  requireAdmin(actor);
  const parsed = confirmedAssignPairingSchema.safeParse(input);
  if (!parsed.success) {
    throw new ValidationError("Invalid pairing", zodFieldErrors(parsed.error));
  }

  const { sessionId, studentEnrolmentId, tutorProfileId } = parsed.data;

  return prisma.$transaction(async (tx) => {
    await lockSession(tx, sessionId);
    const session = await loadSession(tx, sessionId);
    if (session.status === "CANCELLED") {
      throw new ValidationError("Cancelled sessions cannot be paired");
    }
    if (!(await hasConfirmedAssignments(tx, sessionId))) {
      throw new ConflictError("Confirm the draft pairings before editing confirmed pairings");
    }

    const existingActive = await tx.sessionAssignment.findFirst({
      where: { sessionId, studentEnrolmentId, status: "CONFIRMED" },
    });
    if (existingActive?.tutorProfileId === tutorProfileId) {
      throw new ValidationError("Student is already paired with this tutor");
    }

    if (!existingActive) {
      const activeCount = await tx.sessionAssignment.count({
        where: { sessionId, status: "CONFIRMED" },
      });
      if (activeCount >= session.capacity) {
        const message = `Session capacity reached (${session.capacity} of ${session.capacity} students). Remove a student before adding another.`;
        throw new ValidationError(message, { assignments: [message] });
      }
    }

    await validatePairingAssignments(tx, session, [{ studentEnrolmentId, tutorProfileId }]);

    if (existingActive) {
      await tx.sessionAssignment.update({
        where: { id: existingActive.id },
        data: { status: "REMOVED" },
      });
      await tx.sessionAssignmentHistory.create({
        data: {
          sessionId,
          studentEnrolmentId,
          tutorProfileId: existingActive.tutorProfileId,
          action: "REMOVED",
          actorUserId: actor.id,
        },
      });
    }

    await tx.sessionAssignment.create({
      data: {
        sessionId,
        tutorProfileId,
        studentEnrolmentId,
        status: "CONFIRMED",
        createdByUserId: actor.id,
      },
    });
    await tx.sessionAssignmentHistory.create({
      data: {
        sessionId,
        studentEnrolmentId,
        tutorProfileId,
        action: "ASSIGNED",
        actorUserId: actor.id,
      },
    });

    return { studentEnrolmentId, tutorProfileId, reassigned: Boolean(existingActive) };
  });
}

export async function removeConfirmedPairing(
  actor: Actor,
  input: unknown,
): Promise<{ studentEnrolmentId: string }> {
  requireAdmin(actor);
  const parsed = removeConfirmedPairingSchema.safeParse(input);
  if (!parsed.success) {
    throw new ValidationError("Invalid pairing", zodFieldErrors(parsed.error));
  }

  const { sessionId, studentEnrolmentId } = parsed.data;

  await prisma.$transaction(async (tx) => {
    await lockSession(tx, sessionId);
    await loadSession(tx, sessionId);
    if (!(await hasConfirmedAssignments(tx, sessionId))) {
      throw new ConflictError("Confirm the draft pairings before editing confirmed pairings");
    }

    const active = await tx.sessionAssignment.findFirst({
      where: { sessionId, studentEnrolmentId, status: "CONFIRMED" },
    });
    if (!active) {
      throw new NotFoundError("No confirmed pairing found for this student");
    }

    await tx.sessionAssignment.update({
      where: { id: active.id },
      data: { status: "REMOVED" },
    });
    await tx.sessionAssignmentHistory.create({
      data: {
        sessionId,
        studentEnrolmentId,
        tutorProfileId: active.tutorProfileId,
        action: "REMOVED",
        actorUserId: actor.id,
      },
    });
  });

  return { studentEnrolmentId };
}
