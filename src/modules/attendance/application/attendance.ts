import type { Prisma } from "@prisma/client";
import { prisma } from "@/src/shared/database/prisma";
import { ForbiddenError, NotFoundError, ValidationError } from "@/src/shared/errors/app-error";
import { zodFieldErrors } from "@/src/shared/validation/zod";
import {
  dbDateToIsoDate,
  isoDateToDbDate,
  todayIsoDateInBusinessTimezone,
} from "@/src/shared/time/calendar";
import { hasRole, type Actor } from "@/src/modules/identity";
import type { SessionStatus } from "@/src/modules/sessions/domain/status";
import type { AcademicYearStatus } from "@/src/modules/academic-years/domain/status";
import { evaluateStudentStatusOnConfirmedAttendance } from "@/src/modules/students/domain/profile";
import type { StudentStatus, EnglishLevel } from "@/src/modules/students/domain/profile";
import {
  calculateTermAttendanceCompliance,
  type AttendanceSource,
  type AttendanceStatus,
  type TermCompliance,
} from "../domain/attendance";
import {
  addAdminSessionNoteSchema,
  adminOverrideAttendanceSchema,
  saveTutorSessionLogSchema,
} from "../validation/schemas";

export interface SessionNoteFields {
  covered: string | null;
  progress: string | null;
  followUp: string | null;
  handover: string | null;
}

export interface AttendanceView {
  status: AttendanceStatus;
  source: AttendanceSource;
  isAdminOverride: boolean;
  markedAt: Date;
}

export interface TutorSessionStudentLog {
  enrolmentId: string;
  name: string;
  grade: string;
  attendance: AttendanceView | null;
  note: (SessionNoteFields & { updatedAt: Date }) | null;
  notesComplete: boolean;
  previousLogs: Array<
    SessionNoteFields & {
      sessionId: string;
      date: string;
      startTime: string;
      endTime: string;
      tutorName: string;
      updatedAt: Date;
    }
  >;
}

export interface TutorSessionDetail {
  session: {
    id: string;
    date: string;
    startTime: string;
    endTime: string;
    status: SessionStatus;
    academicYearId: string;
    academicYearName: string;
    academicYearStatus: AcademicYearStatus;
  };
  canEdit: boolean;
  students: TutorSessionStudentLog[];
}

export interface TutorSessionSummary {
  sessionId: string;
  date: string;
  startTime: string;
  endTime: string;
  status: SessionStatus;
  academicYearName: string;
  academicYearStatus: AcademicYearStatus;
  className: string;
  students: { enrolmentId: string; name: string }[];
  missingNotesCount: number;
}

export interface AdminStudentAttendanceRow {
  enrolmentId: string;
  name: string;
  grade: string;
  tutorName: string;
  attendance: (AttendanceView & { markedByName: string }) | null;
  notes: Array<SessionNoteFields & { id: string; tutorName: string; updatedAt: Date }>;
  noteComplete: boolean;
}

export interface AdminSessionAttendanceDetail {
  session: {
    id: string;
    date: string;
    startTime: string;
    endTime: string;
    status: SessionStatus;
    academicYearId: string;
    academicYearName: string;
    academicYearStatus: AcademicYearStatus;
  };
  students: AdminStudentAttendanceRow[];
  adminNotes: Array<{ id: string; authorName: string; content: string; createdAt: Date }>;
  summary: {
    totalStudents: number;
    present: number;
    absent: number;
    notRecorded: number;
    overrides: number;
    missingNotes: number;
  };
}

export interface AdminAttendanceSessionSummary {
  sessionId: string;
  date: string;
  startTime: string;
  endTime: string;
  status: SessionStatus;
  academicYearName: string;
  className: string;
  pairedStudents: number;
  presentCount: number;
  absentCount: number;
  notRecordedCount: number;
  missingNotesCount: number;
}

export interface StudentTermAttendanceRecord {
  term: { id: string; name: string; startDate: string; endDate: string };
  compliance: TermCompliance;
  sessions: Array<{
    sessionId: string;
    date: string;
    startTime: string;
    endTime: string;
    status: SessionStatus;
    attendanceStatus: AttendanceStatus | null;
    includedInCompliance: boolean;
  }>;
}

export interface StudentAttendanceYearRecord {
  enrolmentId: string;
  academicYearId: string;
  academicYearName: string;
  academicYearStatus: AcademicYearStatus;
  enrolmentStatus: StudentStatus;
  requiredPercentage: number;
  terms: StudentTermAttendanceRecord[];
}

export interface StudentSessionView {
  sessionId: string;
  date: string;
  startTime: string;
  endTime: string;
  status: SessionStatus;
  academicYearName: string;
  className: string;
  tutorName: string;
}

function requireAdminActor(actor: Actor): void {
  if (!hasRole(actor, "ADMIN")) {
    throw new ForbiddenError();
  }
}

async function requireTutorProfile(actor: Actor) {
  if (!hasRole(actor, "TUTOR")) {
    throw new ForbiddenError();
  }
  const profile = await prisma.tutorProfile.findUnique({ where: { userId: actor.id } });
  if (!profile) {
    throw new NotFoundError("Tutor profile not found");
  }
  return profile;
}

async function requireStudentProfile(actor: Actor) {
  if (!hasRole(actor, "STUDENT")) {
    throw new ForbiddenError();
  }
  const profile = await prisma.studentProfile.findUnique({ where: { userId: actor.id } });
  if (!profile) {
    throw new NotFoundError("Student profile not found");
  }
  return profile;
}

async function lockSession(tx: Prisma.TransactionClient, sessionId: string): Promise<void> {
  await tx.$queryRaw`SELECT "id" FROM "sessions" WHERE "id" = ${sessionId} FOR UPDATE`;
}

function normalizeNoteFields(fields: {
  covered?: string | null;
  progress?: string | null;
  followUp?: string | null;
  handover?: string | null;
}): SessionNoteFields {
  const clean = (value: string | null | undefined): string | null => {
    if (!value) {
      return null;
    }
    const trimmed = value.trim();
    return trimmed === "" ? null : trimmed;
  };
  return {
    covered: clean(fields.covered),
    progress: clean(fields.progress),
    followUp: clean(fields.followUp),
    handover: clean(fields.handover),
  };
}

function hasNoteContent(fields: SessionNoteFields): boolean {
  return Boolean(fields.covered || fields.progress || fields.followUp || fields.handover);
}

async function syncEnrolmentActivation(
  tx: Prisma.TransactionClient,
  enrolmentId: string,
  studentMinSessions: number,
): Promise<boolean> {
  const enrolment = await tx.studentEnrolment.findUnique({ where: { id: enrolmentId } });
  if (!enrolment || enrolment.status !== "TRIAL") {
    return false;
  }

  const confirmedAttendances = await tx.attendance.count({
    where: {
      studentEnrolmentId: enrolmentId,
      status: "PRESENT",
      session: {
        academicYearId: enrolment.academicYearId,
        classId: enrolment.classId,
        status: { not: "CANCELLED" },
      },
    },
  });

  const nextStatus = evaluateStudentStatusOnConfirmedAttendance({
    currentStatus: "TRIAL",
    confirmedAttendances,
    studentMinSessions,
  });

  if (nextStatus === "ACTIVE") {
    await tx.studentEnrolment.update({
      where: { id: enrolmentId },
      data: { status: "ACTIVE" },
    });
    return true;
  }

  return false;
}

export async function getTutorSessionDetail(
  actor: Actor,
  sessionId: string,
): Promise<TutorSessionDetail> {
  const profile = await requireTutorProfile(actor);
  const session = await prisma.session.findUnique({
    where: { id: sessionId },
    include: { academicYear: { include: { settings: true } } },
  });
  if (!session) {
    throw new NotFoundError("Session not found");
  }

  const assignments = await prisma.sessionAssignment.findMany({
    where: { sessionId, tutorProfileId: profile.id, status: "CONFIRMED" },
    include: { studentEnrolment: { include: { studentProfile: true } } },
  });

  if (assignments.length === 0) {
    throw new ForbiddenError("You are not assigned to this session");
  }

  const enrolmentIds = assignments.map((assignment) => assignment.studentEnrolmentId);
  const [attendanceRows, notes, previousNotes, activeMembership] = await Promise.all([
    prisma.attendance.findMany({
      where: { sessionId, studentEnrolmentId: { in: enrolmentIds } },
    }),
    prisma.studentSessionNote.findMany({
      where: { sessionId, studentEnrolmentId: { in: enrolmentIds } },
    }),
    prisma.studentSessionNote.findMany({
      where: {
        studentEnrolmentId: { in: enrolmentIds },
        sessionId: { not: sessionId },
      },
      include: {
        session: { select: { id: true, date: true, startTime: true, endTime: true } },
        tutorProfile: { include: { user: { select: { displayName: true } } } },
      },
      orderBy: { session: { date: "desc" } },
    }),
    prisma.tutorYearMembership.findUnique({
      where: {
        academicYearId_tutorProfileId: {
          academicYearId: session.academicYearId,
          tutorProfileId: profile.id,
        },
      },
    }),
  ]);

  const attendanceByEnrolment = new Map(attendanceRows.map((row) => [row.studentEnrolmentId, row]));
  const ownNoteByEnrolment = new Map(
    notes
      .filter((note) => note.tutorProfileId === profile.id)
      .map((note) => [note.studentEnrolmentId, note]),
  );
  const previousByEnrolment = new Map<string, TutorSessionStudentLog["previousLogs"]>();
  for (const note of previousNotes) {
    const fields = normalizeNoteFields(note);
    if (!hasNoteContent(fields)) {
      continue;
    }
    const list = previousByEnrolment.get(note.studentEnrolmentId) ?? [];
    list.push({
      ...fields,
      sessionId: note.session.id,
      date: dbDateToIsoDate(note.session.date),
      startTime: note.session.startTime,
      endTime: note.session.endTime,
      tutorName: note.tutorProfile.user.displayName,
      updatedAt: note.updatedAt,
    });
    previousByEnrolment.set(note.studentEnrolmentId, list);
  }

  const canEdit = session.academicYear.status === "ACTIVE" && activeMembership?.status === "ACTIVE";

  return {
    session: {
      id: session.id,
      date: dbDateToIsoDate(session.date),
      startTime: session.startTime,
      endTime: session.endTime,
      status: session.status as SessionStatus,
      academicYearId: session.academicYearId,
      academicYearName: session.academicYear.name,
      academicYearStatus: session.academicYear.status as AcademicYearStatus,
    },
    canEdit,
    students: assignments
      .map((assignment) => {
        const attendance = attendanceByEnrolment.get(assignment.studentEnrolmentId);
        const note = ownNoteByEnrolment.get(assignment.studentEnrolmentId);
        const noteFields = note ? normalizeNoteFields(note) : null;
        return {
          enrolmentId: assignment.studentEnrolmentId,
          name: assignment.studentEnrolment.studentProfile.name,
          grade: assignment.studentEnrolment.studentProfile.grade,
          attendance: attendance
            ? {
                status: attendance.status as AttendanceStatus,
                source: attendance.source as AttendanceSource,
                isAdminOverride: attendance.isAdminOverride,
                markedAt: attendance.markedAt,
              }
            : null,
          note:
            note && noteFields && hasNoteContent(noteFields)
              ? { ...noteFields, updatedAt: note.updatedAt }
              : null,
          notesComplete: Boolean(note && noteFields && hasNoteContent(noteFields)),
          previousLogs: previousByEnrolment.get(assignment.studentEnrolmentId) ?? [],
        };
      })
      .sort((a, b) => a.name.localeCompare(b.name)),
  };
}

export async function saveTutorSessionLog(
  actor: Actor,
  input: unknown,
): Promise<{ savedCount: number; missingNotesCount: number; activatedStudentNames: string[] }> {
  const profile = await requireTutorProfile(actor);
  const parsed = saveTutorSessionLogSchema.safeParse(input);
  if (!parsed.success) {
    throw new ValidationError("Invalid session log", zodFieldErrors(parsed.error));
  }

  const { sessionId, entries } = parsed.data;
  const activatedStudentNames: string[] = [];
  let missingNotesCount = 0;

  await prisma.$transaction(async (tx) => {
    await lockSession(tx, sessionId);
    const session = await tx.session.findUnique({
      where: { id: sessionId },
      include: { academicYear: { include: { settings: true } } },
    });
    if (!session) {
      throw new NotFoundError("Session not found");
    }
    if (session.status === "CANCELLED") {
      throw new ValidationError("Cancelled sessions cannot be logged");
    }
    if (session.academicYear.status !== "ACTIVE") {
      throw new ForbiddenError("Historical academic years are read-only");
    }

    const activeMembership = await tx.tutorYearMembership.findUnique({
      where: {
        academicYearId_tutorProfileId: {
          academicYearId: session.academicYearId,
          tutorProfileId: profile.id,
        },
      },
    });
    if (!activeMembership || activeMembership.status !== "ACTIVE") {
      throw new ForbiddenError("You are not an active tutor for this academic year");
    }

    const assignments = await tx.sessionAssignment.findMany({
      where: { sessionId, tutorProfileId: profile.id, status: "CONFIRMED" },
      include: { studentEnrolment: { include: { studentProfile: true } } },
    });
    const assignedById = new Map(
      assignments.map((assignment) => [assignment.studentEnrolmentId, assignment]),
    );

    if (assignedById.size === 0) {
      throw new ForbiddenError("You are not assigned to this session");
    }

    for (const entry of entries) {
      const assignment = assignedById.get(entry.studentEnrolmentId);
      if (!assignment) {
        throw new ValidationError("Only students assigned to you for this session can be logged", {
          entries: ["Only students assigned to you for this session can be logged"],
        });
      }
    }

    const studentMinSessions = session.academicYear.settings?.studentMinSessions ?? 2;
    const now = new Date();
    const activatedIds = new Set<string>();

    for (const entry of entries) {
      const assignment = assignedById.get(entry.studentEnrolmentId);
      if (!assignment) {
        throw new ValidationError("Only students assigned to you for this session can be logged");
      }

      const existingAttendance = await tx.attendance.findUnique({
        where: {
          sessionId_studentEnrolmentId: {
            sessionId,
            studentEnrolmentId: entry.studentEnrolmentId,
          },
        },
      });

      if (!existingAttendance?.isAdminOverride) {
        const nextStatus = entry.present ? "PRESENT" : "ABSENT";
        if (!existingAttendance) {
          const created = await tx.attendance.create({
            data: {
              sessionId,
              studentEnrolmentId: entry.studentEnrolmentId,
              status: nextStatus,
              source: "TUTOR",
              markedByUserId: actor.id,
              markedAt: now,
              isAdminOverride: false,
            },
          });
          await tx.attendanceAuditEvent.create({
            data: {
              attendanceId: created.id,
              previousValue: null,
              newValue: nextStatus,
              actorUserId: actor.id,
            },
          });
        } else if (
          existingAttendance.status !== nextStatus ||
          existingAttendance.source !== "TUTOR"
        ) {
          await tx.attendance.update({
            where: { id: existingAttendance.id },
            data: {
              status: nextStatus,
              source: "TUTOR",
              markedByUserId: actor.id,
              markedAt: now,
              isAdminOverride: false,
            },
          });
          await tx.attendanceAuditEvent.create({
            data: {
              attendanceId: existingAttendance.id,
              previousValue: existingAttendance.status,
              newValue: nextStatus,
              actorUserId: actor.id,
            },
          });
        }
      }

      const fields = normalizeNoteFields(entry);
      const noteHasContent = hasNoteContent(fields);
      const existingNote = await tx.studentSessionNote.findUnique({
        where: {
          sessionId_studentEnrolmentId_tutorProfileId: {
            sessionId,
            studentEnrolmentId: entry.studentEnrolmentId,
            tutorProfileId: profile.id,
          },
        },
      });

      if (noteHasContent) {
        await tx.studentSessionNote.upsert({
          where: {
            sessionId_studentEnrolmentId_tutorProfileId: {
              sessionId,
              studentEnrolmentId: entry.studentEnrolmentId,
              tutorProfileId: profile.id,
            },
          },
          create: {
            sessionId,
            studentEnrolmentId: entry.studentEnrolmentId,
            tutorProfileId: profile.id,
            ...fields,
          },
          update: fields,
        });
      } else {
        if (existingNote) {
          await tx.studentSessionNote.delete({ where: { id: existingNote.id } });
        }
        missingNotesCount += 1;
      }

      const activated = await syncEnrolmentActivation(
        tx,
        entry.studentEnrolmentId,
        studentMinSessions,
      );
      if (activated && !activatedIds.has(entry.studentEnrolmentId)) {
        activatedIds.add(entry.studentEnrolmentId);
        activatedStudentNames.push(assignment.studentEnrolment.studentProfile.name);
      }
    }
  });

  return { savedCount: entries.length, missingNotesCount, activatedStudentNames };
}

export async function overrideAttendanceAsAdmin(
  actor: Actor,
  input: unknown,
): Promise<AttendanceView> {
  requireAdminActor(actor);
  const parsed = adminOverrideAttendanceSchema.safeParse(input);
  if (!parsed.success) {
    throw new ValidationError("Invalid attendance override", zodFieldErrors(parsed.error));
  }

  const { sessionId, studentEnrolmentId } = parsed.data;

  return prisma.$transaction(async (tx) => {
    await lockSession(tx, sessionId);
    const session = await tx.session.findUnique({ where: { id: sessionId } });
    if (!session) {
      throw new NotFoundError("Session not found");
    }
    if (session.status === "CANCELLED") {
      throw new ValidationError("Cancelled sessions cannot be marked");
    }

    const assignment = await tx.sessionAssignment.findFirst({
      where: { sessionId, studentEnrolmentId, status: "CONFIRMED" },
    });
    if (!assignment) {
      const message = "Student is not paired to this session";
      throw new ValidationError(message, { studentEnrolmentId: [message] });
    }

    const existing = await tx.attendance.findUnique({
      where: { sessionId_studentEnrolmentId: { sessionId, studentEnrolmentId } },
    });
    const now = new Date();

    if (existing) {
      const updated = await tx.attendance.update({
        where: { id: existing.id },
        data: {
          status: "ABSENT",
          source: "ADMIN",
          markedByUserId: actor.id,
          markedAt: now,
          isAdminOverride: true,
        },
      });
      await tx.attendanceAuditEvent.create({
        data: {
          attendanceId: existing.id,
          previousValue: existing.status,
          newValue: "ABSENT",
          actorUserId: actor.id,
        },
      });
      return {
        status: updated.status as AttendanceStatus,
        source: updated.source as AttendanceSource,
        isAdminOverride: updated.isAdminOverride,
        markedAt: updated.markedAt,
      };
    }

    const created = await tx.attendance.create({
      data: {
        sessionId,
        studentEnrolmentId,
        status: "ABSENT",
        source: "ADMIN",
        markedByUserId: actor.id,
        markedAt: now,
        isAdminOverride: true,
      },
    });
    await tx.attendanceAuditEvent.create({
      data: {
        attendanceId: created.id,
        previousValue: null,
        newValue: "ABSENT",
        actorUserId: actor.id,
      },
    });
    return {
      status: created.status as AttendanceStatus,
      source: created.source as AttendanceSource,
      isAdminOverride: created.isAdminOverride,
      markedAt: created.markedAt,
    };
  });
}

export async function addAdminSessionNote(actor: Actor, input: unknown): Promise<{ id: string }> {
  requireAdminActor(actor);
  const parsed = addAdminSessionNoteSchema.safeParse(input);
  if (!parsed.success) {
    throw new ValidationError("Invalid admin note", zodFieldErrors(parsed.error));
  }

  const session = await prisma.session.findUnique({ where: { id: parsed.data.sessionId } });
  if (!session) {
    throw new NotFoundError("Session not found");
  }

  const note = await prisma.adminSessionNote.create({
    data: {
      sessionId: parsed.data.sessionId,
      authorUserId: actor.id,
      content: parsed.data.content,
    },
  });
  return { id: note.id };
}

export async function getAdminSessionAttendanceDetail(
  actor: Actor,
  sessionId: string,
): Promise<AdminSessionAttendanceDetail> {
  requireAdminActor(actor);
  const session = await prisma.session.findUnique({
    where: { id: sessionId },
    include: {
      academicYear: { select: { id: true, name: true, status: true } },
    },
  });
  if (!session) {
    throw new NotFoundError("Session not found");
  }

  const assignments = await prisma.sessionAssignment.findMany({
    where: { sessionId, status: "CONFIRMED" },
    include: {
      studentEnrolment: { include: { studentProfile: true } },
      tutorProfile: { include: { user: { select: { displayName: true } } } },
    },
  });
  const enrolmentIds = assignments.map((assignment) => assignment.studentEnrolmentId);

  const [attendanceRows, notes, adminNotes] = await Promise.all([
    prisma.attendance.findMany({
      where: { sessionId, studentEnrolmentId: { in: enrolmentIds } },
      include: { markedBy: { select: { displayName: true } } },
    }),
    prisma.studentSessionNote.findMany({
      where: { sessionId, studentEnrolmentId: { in: enrolmentIds } },
      include: { tutorProfile: { include: { user: { select: { displayName: true } } } } },
      orderBy: { updatedAt: "asc" },
    }),
    prisma.adminSessionNote.findMany({
      where: { sessionId },
      include: { author: { select: { displayName: true } } },
      orderBy: { createdAt: "asc" },
    }),
  ]);

  const attendanceByEnrolment = new Map(attendanceRows.map((row) => [row.studentEnrolmentId, row]));
  const notesByEnrolment = new Map<
    string,
    Array<SessionNoteFields & { id: string; tutorName: string; updatedAt: Date }>
  >();
  for (const note of notes) {
    const fields = normalizeNoteFields(note);
    if (!hasNoteContent(fields)) {
      continue;
    }
    const list = notesByEnrolment.get(note.studentEnrolmentId) ?? [];
    list.push({
      ...fields,
      id: note.id,
      tutorName: note.tutorProfile.user.displayName,
      updatedAt: note.updatedAt,
    });
    notesByEnrolment.set(note.studentEnrolmentId, list);
  }

  const today = todayIsoDateInBusinessTimezone();
  const sessionDate = dbDateToIsoDate(session.date);
  const countMissingNotes = session.status !== "CANCELLED" && sessionDate <= today;

  const students: AdminStudentAttendanceRow[] = assignments
    .map((assignment) => {
      const attendance = attendanceByEnrolment.get(assignment.studentEnrolmentId);
      const studentNotes = notesByEnrolment.get(assignment.studentEnrolmentId) ?? [];
      return {
        enrolmentId: assignment.studentEnrolmentId,
        name: assignment.studentEnrolment.studentProfile.name,
        grade: assignment.studentEnrolment.studentProfile.grade,
        tutorName: assignment.tutorProfile.user.displayName,
        attendance: attendance
          ? {
              status: attendance.status as AttendanceStatus,
              source: attendance.source as AttendanceSource,
              isAdminOverride: attendance.isAdminOverride,
              markedAt: attendance.markedAt,
              markedByName: attendance.markedBy.displayName,
            }
          : null,
        notes: studentNotes,
        noteComplete: studentNotes.length > 0,
      };
    })
    .sort((a, b) => a.name.localeCompare(b.name));

  const present = students.filter((student) => student.attendance?.status === "PRESENT").length;
  const absent = students.filter((student) => student.attendance?.status === "ABSENT").length;
  const notRecorded = students.filter((student) => !student.attendance).length;
  const overrides = students.filter((student) => student.attendance?.isAdminOverride).length;
  const missingNotes = countMissingNotes
    ? students.filter((student) => !student.noteComplete).length
    : 0;

  return {
    session: {
      id: session.id,
      date: sessionDate,
      startTime: session.startTime,
      endTime: session.endTime,
      status: session.status as SessionStatus,
      academicYearId: session.academicYearId,
      academicYearName: session.academicYear.name,
      academicYearStatus: session.academicYear.status as AcademicYearStatus,
    },
    students,
    adminNotes: adminNotes.map((note) => ({
      id: note.id,
      authorName: note.author.displayName,
      content: note.content,
      createdAt: note.createdAt,
    })),
    summary: {
      totalStudents: students.length,
      present,
      absent,
      notRecorded,
      overrides,
      missingNotes,
    },
  };
}

export async function listAdminAttendanceSessions(
  actor: Actor,
  sessionIds?: string[],
): Promise<AdminAttendanceSessionSummary[]> {
  requireAdminActor(actor);
  const sessions = await prisma.session.findMany({
    where: sessionIds ? { id: { in: sessionIds } } : undefined,
    include: {
      academicYear: { select: { name: true } },
      academicClass: { select: { name: true } },
      assignments: {
        where: { status: "CONFIRMED" },
        select: { studentEnrolmentId: true },
      },
      attendance: { select: { studentEnrolmentId: true, status: true } },
      studentNotes: { select: { studentEnrolmentId: true } },
    },
    orderBy: [{ date: "desc" }, { startTime: "asc" }],
  });
  const today = todayIsoDateInBusinessTimezone();

  return sessions.map((session) => {
    const assignedIds = new Set(
      session.assignments.map((assignment) => assignment.studentEnrolmentId),
    );
    const attendanceMap = new Map(
      session.attendance.map((row) => [row.studentEnrolmentId, row.status]),
    );
    const noteIds = new Set(session.studentNotes.map((note) => note.studentEnrolmentId));
    const date = dbDateToIsoDate(session.date);
    let presentCount = 0;
    let absentCount = 0;
    let notRecordedCount = 0;
    for (const enrolmentId of assignedIds) {
      const status = attendanceMap.get(enrolmentId);
      if (status === "PRESENT") {
        presentCount += 1;
      } else if (status === "ABSENT") {
        absentCount += 1;
      } else {
        notRecordedCount += 1;
      }
    }
    const missingNotesCount =
      session.status !== "CANCELLED" && date <= today
        ? Array.from(assignedIds).filter((enrolmentId) => !noteIds.has(enrolmentId)).length
        : 0;

    return {
      sessionId: session.id,
      date,
      startTime: session.startTime,
      endTime: session.endTime,
      status: session.status as SessionStatus,
      academicYearName: session.academicYear.name,
      className: session.academicClass.name,
      pairedStudents: assignedIds.size,
      presentCount,
      absentCount,
      notRecordedCount,
      missingNotesCount,
    };
  });
}

async function getTutorSessionSummaries(
  actor: Actor,
  scope: "upcoming" | "past",
): Promise<TutorSessionSummary[]> {
  const profile = await requireTutorProfile(actor);
  const today = todayIsoDateInBusinessTimezone();
  const todayDb = isoDateToDbDate(today);

  const sessions = await prisma.session.findMany({
    where: {
      status: { not: "CANCELLED" },
      assignments: { some: { tutorProfileId: profile.id, status: "CONFIRMED" } },
      date: scope === "upcoming" ? { gte: todayDb } : { lt: todayDb },
    },
    include: {
      academicYear: { select: { name: true, status: true } },
      academicClass: { select: { name: true } },
      assignments: {
        where: { tutorProfileId: profile.id, status: "CONFIRMED" },
        include: {
          studentEnrolment: { include: { studentProfile: { select: { name: true } } } },
        },
      },
    },
    orderBy:
      scope === "upcoming"
        ? [{ date: "asc" }, { startTime: "asc" }]
        : [{ date: "desc" }, { startTime: "desc" }],
  });

  const sessionIds = sessions.map((session) => session.id);
  const notes =
    scope === "past" && sessionIds.length > 0
      ? await prisma.studentSessionNote.findMany({
          where: {
            sessionId: { in: sessionIds },
            tutorProfileId: profile.id,
          },
          select: { sessionId: true, studentEnrolmentId: true },
        })
      : [];
  const noteKeys = new Set(notes.map((note) => `${note.sessionId}:${note.studentEnrolmentId}`));

  return sessions.map((session) => {
    const students = session.assignments
      .map((assignment) => ({
        enrolmentId: assignment.studentEnrolmentId,
        name: assignment.studentEnrolment.studentProfile.name,
      }))
      .sort((a, b) => a.name.localeCompare(b.name));
    const missingNotesCount =
      scope === "past"
        ? students.filter((student) => !noteKeys.has(`${session.id}:${student.enrolmentId}`)).length
        : 0;
    return {
      sessionId: session.id,
      date: dbDateToIsoDate(session.date),
      startTime: session.startTime,
      endTime: session.endTime,
      status: session.status as SessionStatus,
      academicYearName: session.academicYear.name,
      academicYearStatus: session.academicYear.status as AcademicYearStatus,
      className: session.academicClass.name,
      students,
      missingNotesCount,
    };
  });
}

export async function getTutorUpcomingSessions(actor: Actor): Promise<TutorSessionSummary[]> {
  return getTutorSessionSummaries(actor, "upcoming");
}

export async function getTutorPastSessions(actor: Actor): Promise<TutorSessionSummary[]> {
  return getTutorSessionSummaries(actor, "past");
}

export interface StudentEnrolmentListRow {
  enrolmentId: string;
  academicYearId: string;
  academicYearName: string;
  academicYearStatus: AcademicYearStatus;
  enrolmentStatus: StudentStatus;
  englishLevel: EnglishLevel;
  studentName: string;
  grade: string;
}

export async function getStudentAttendanceRecords(
  actor: Actor,
): Promise<StudentAttendanceYearRecord[]> {
  const profile = await requireStudentProfile(actor);
  const enrolments = await prisma.studentEnrolment.findMany({
    where: { studentProfileId: profile.id },
    include: {
      academicYear: {
        include: {
          settings: true,
          terms: { orderBy: { startDate: "asc" } },
        },
      },
    },
    orderBy: { enrolledAt: "desc" },
  });

  const results: StudentAttendanceYearRecord[] = [];

  for (const enrolment of enrolments) {
    const requiredPercentage = enrolment.academicYear.settings?.attendanceRequiredPercentage ?? 80;
    const terms: StudentTermAttendanceRecord[] = [];

    for (const term of enrolment.academicYear.terms) {
      const termStartIso = dbDateToIsoDate(term.startDate);
      const termEndIso = dbDateToIsoDate(term.endDate);
      const sessions = await prisma.session.findMany({
        where: {
          academicYearId: enrolment.academicYearId,
          classId: enrolment.classId,
          date: { gte: term.startDate, lte: term.endDate },
          status: { not: "CANCELLED" },
        },
        orderBy: [{ date: "asc" }, { startTime: "asc" }],
      });
      const sessionIds = sessions.map((session) => session.id);
      const attendanceRows = await prisma.attendance.findMany({
        where: {
          studentEnrolmentId: enrolment.id,
          sessionId: { in: sessionIds },
        },
        select: { sessionId: true, status: true },
      });
      const attendanceBySession = new Map(
        attendanceRows.map((row) => [row.sessionId, row.status as AttendanceStatus]),
      );

      const eligibleSessions = sessions.filter(
        (session) => todayIsoDateInBusinessTimezone(session.createdAt) <= termStartIso,
      );
      const attendedSessions = eligibleSessions.filter(
        (session) => attendanceBySession.get(session.id) === "PRESENT",
      ).length;

      const compliance = calculateTermAttendanceCompliance({
        eligibleSessionCount: eligibleSessions.length,
        attendedSessionCount: attendedSessions,
        requiredPercentage,
      });

      terms.push({
        term: {
          id: term.id,
          name: term.name,
          startDate: termStartIso,
          endDate: termEndIso,
        },
        compliance,
        sessions: sessions.map((session) => ({
          sessionId: session.id,
          date: dbDateToIsoDate(session.date),
          startTime: session.startTime,
          endTime: session.endTime,
          status: session.status as SessionStatus,
          attendanceStatus: attendanceBySession.get(session.id) ?? null,
          includedInCompliance: todayIsoDateInBusinessTimezone(session.createdAt) <= termStartIso,
        })),
      });
    }

    results.push({
      enrolmentId: enrolment.id,
      academicYearId: enrolment.academicYearId,
      academicYearName: enrolment.academicYear.name,
      academicYearStatus: enrolment.academicYear.status as AcademicYearStatus,
      enrolmentStatus: enrolment.status as StudentStatus,
      requiredPercentage,
      terms,
    });
  }

  return results;
}

export async function getStudentSessions(actor: Actor): Promise<{
  today: string;
  sessions: StudentSessionView[];
}> {
  const profile = await requireStudentProfile(actor);
  const enrolments = await prisma.studentEnrolment.findMany({
    where: { studentProfileId: profile.id },
    select: { id: true, classId: true },
  });
  const enrolmentIds = enrolments.map((enrolment) => enrolment.id);
  const classIdByEnrolment = new Map(
    enrolments.map((enrolment) => [enrolment.id, enrolment.classId]),
  );

  const assignments = await prisma.sessionAssignment.findMany({
    where: { studentEnrolmentId: { in: enrolmentIds }, status: "CONFIRMED" },
    include: {
      session: {
        include: {
          academicYear: { select: { name: true } },
          academicClass: { select: { name: true } },
        },
      },
      tutorProfile: { include: { user: { select: { displayName: true } } } },
    },
    orderBy: [{ session: { date: "asc" } }, { session: { startTime: "asc" } }],
  });

  return {
    today: todayIsoDateInBusinessTimezone(),
    sessions: assignments
      .filter(
        (assignment) =>
          assignment.session.classId === classIdByEnrolment.get(assignment.studentEnrolmentId),
      )
      .map((assignment) => ({
        sessionId: assignment.sessionId,
        date: dbDateToIsoDate(assignment.session.date),
        startTime: assignment.session.startTime,
        endTime: assignment.session.endTime,
        status: assignment.session.status as SessionStatus,
        academicYearName: assignment.session.academicYear.name,
        className: assignment.session.academicClass.name,
        tutorName: assignment.tutorProfile.user.displayName,
      })),
  };
}

export async function getStudentProfileSummary(actor: Actor): Promise<{
  studentName: string;
  grade: string;
  englishLevel: EnglishLevel;
}> {
  const profile = await requireStudentProfile(actor);
  return {
    studentName: profile.name,
    grade: profile.grade,
    englishLevel: profile.englishLevel as EnglishLevel,
  };
}

export interface AdminStudentSessionSummary {
  sessionId: string;
  date: string;
  startTime: string;
  endTime: string;
  className: string;
  academicYearName: string;
  tutorName: string | null;
  pairingStatus: "DRAFT" | "CONFIRMED" | "NONE";
  attendanceStatus: AttendanceStatus | null;
}

export async function getAdminStudentOperationalSummary(
  actor: Actor,
  studentProfileId: string,
): Promise<AdminStudentSessionSummary[]> {
  requireAdminActor(actor);

  const enrolments = await prisma.studentEnrolment.findMany({
    where: { studentProfileId },
    select: { id: true },
  });
  const enrolmentIds = enrolments.map((enrolment) => enrolment.id);
  if (enrolmentIds.length === 0) {
    return [];
  }

  const assignments = await prisma.sessionAssignment.findMany({
    where: {
      studentEnrolmentId: { in: enrolmentIds },
      status: { in: ["DRAFT", "CONFIRMED"] },
    },
    include: {
      session: {
        include: {
          academicYear: { select: { name: true } },
          academicClass: { select: { name: true } },
        },
      },
      tutorProfile: { include: { user: { select: { displayName: true } } } },
    },
    orderBy: [{ session: { date: "desc" } }, { session: { startTime: "desc" } }],
    take: 8,
  });

  const attendanceRows = await prisma.attendance.findMany({
    where: {
      studentEnrolmentId: { in: enrolmentIds },
      sessionId: { in: assignments.map((assignment) => assignment.sessionId) },
    },
    select: { sessionId: true, studentEnrolmentId: true, status: true },
  });
  const attendanceByKey = new Map(
    attendanceRows.map((row) => [`${row.sessionId}:${row.studentEnrolmentId}`, row.status]),
  );

  return assignments.map((assignment) => ({
    sessionId: assignment.sessionId,
    date: dbDateToIsoDate(assignment.session.date),
    startTime: assignment.session.startTime,
    endTime: assignment.session.endTime,
    className: assignment.session.academicClass.name,
    academicYearName: assignment.session.academicYear.name,
    tutorName: assignment.tutorProfile.user.displayName,
    pairingStatus: assignment.status as "DRAFT" | "CONFIRMED",
    attendanceStatus:
      (attendanceByKey.get(`${assignment.sessionId}:${assignment.studentEnrolmentId}`) as
        AttendanceStatus | undefined) ?? null,
  }));
}

export async function getStudentEnrolments(actor: Actor): Promise<StudentEnrolmentListRow[]> {
  const profile = await requireStudentProfile(actor);
  const enrolments = await prisma.studentEnrolment.findMany({
    where: { studentProfileId: profile.id },
    include: { academicYear: true },
    orderBy: { enrolledAt: "desc" },
  });
  return enrolments.map((enrolment) => ({
    enrolmentId: enrolment.id,
    academicYearId: enrolment.academicYearId,
    academicYearName: enrolment.academicYear.name,
    academicYearStatus: enrolment.academicYear.status as AcademicYearStatus,
    enrolmentStatus: enrolment.status as StudentStatus,
    englishLevel: profile.englishLevel as EnglishLevel,
    studentName: profile.name,
    grade: profile.grade,
  }));
}
