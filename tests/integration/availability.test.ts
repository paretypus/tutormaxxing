import { afterAll, describe, expect, it } from "vitest";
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
  updateAcademicYear,
  type YearSettings,
} from "@/src/modules/academic-years";
import {
  addTutorYearMembership,
  createTutor,
  removeTutorYearMembership,
} from "@/src/modules/tutors";
import { createSession } from "@/src/modules/sessions";
import { defaultClassId } from "../helpers/academic-class";
import {
  getAdminAvailabilityOverview,
  getTutorAvailabilityCalendar,
  listPendingAvailabilityChangeRequests,
  listTutorAvailabilityYears,
  requestAvailabilityChange,
  saveTutorAvailability,
} from "@/src/modules/availability";

const runId = randomUUID().slice(0, 8);
const prefix = `itest-a-${runId}-`;
const admin: Actor = { id: "itest-availability-admin", roles: ["ADMIN"] };

const defaultSettings: YearSettings = {
  sessionDefaultCapacity: 7,
  tutorMinSessionsPerMonth: 2,
  studentMinSessions: 2,
  attendanceRequiredPercentage: 80,
};

let counter = 0;

async function makeYear(
  label: string,
  options: { status?: "DRAFT" | "ACTIVE" | "ARCHIVED"; settings?: Partial<YearSettings> } = {},
) {
  const created = await createAcademicYear(admin, {
    name: `${prefix}year-${label}-${counter++}`,
    startDate: "2026-09-01",
    endDate: "2027-06-30",
    classNames: ["Default class"],
    settings: { ...defaultSettings, ...options.settings },
  });
  const status = options.status ?? "ACTIVE";
  if (status === "ACTIVE") {
    return updateAcademicYear(admin, {
      academicYearId: created.id,
      name: created.name,
      startDate: created.startDate,
      endDate: created.endDate,
      status: "ACTIVE",
      settings: created.settings,
    });
  }
  if (status === "ARCHIVED") {
    await updateAcademicYear(admin, {
      academicYearId: created.id,
      name: created.name,
      startDate: created.startDate,
      endDate: created.endDate,
      status: "ARCHIVED",
      settings: created.settings,
    });
  }
  return created;
}

async function makeTutor(label: string, yearId: string) {
  const tutor = await createTutor(admin, {
    accountMode: "new",
    displayName: `Tutor ${label} ${counter}`,
    email: `${prefix}${label}-${counter++}@example.com`,
    password: "tutor-password-1",
    contactNumber: "555-0100",
  });
  if (yearId) {
    await addTutorYearMembership(admin, { tutorProfileId: tutor.id, academicYearId: yearId });
  }
  return { tutor, actor: { id: tutor.userId, roles: ["TUTOR"] as const } };
}

async function makeSession(yearId: string, date: string, startTime = "19:00", endTime = "21:00") {
  return createSession(admin, {
    academicYearId: yearId,
    classId: await defaultClassId(yearId),
    termId: null,
    date,
    startTime,
    endTime,
    status: "PLANNED",
  });
}

describe("availability module (PostgreSQL)", () => {
  afterAll(async () => {
    await prisma.academicYear.deleteMany({ where: { name: { startsWith: prefix } } });
    await prisma.user.deleteMany({ where: { email: { startsWith: prefix } } });
  });

  it("groups configured sessions by day and saves draft day selections", async () => {
    const year = await makeYear("calendar");
    const { tutor, actor } = await makeTutor("calendar", year.id);
    const dayOneEarly = await makeSession(year.id, "2026-10-01", "17:00", "18:30");
    const dayOneLate = await makeSession(year.id, "2026-10-01", "19:00", "21:00");
    const dayTwo = await makeSession(year.id, "2026-10-08");
    await makeSession(year.id, "2026-11-05");

    const years = await listTutorAvailabilityYears(actor);
    expect(years.map((item) => item.id)).toEqual([year.id]);

    const calendar = await getTutorAvailabilityCalendar(actor, {
      academicYearId: year.id,
      month: "2026-10",
    });
    expect(calendar.month).toBe("2026-10");
    expect(calendar.monthsWithSessions).toEqual(["2026-10", "2026-11"]);
    expect(calendar.days.map((day) => day.date)).toEqual(["2026-10-01", "2026-10-08"]);
    expect(calendar.days[0]?.sessions.map((session) => session.id)).toEqual([
      dayOneEarly.id,
      dayOneLate.id,
    ]);
    expect(calendar.days[1]?.sessions.map((session) => session.id)).toEqual([dayTwo.id]);
    expect(calendar.submission).toBeNull();
    expect(calendar.minimumSessions).toBe(2);
    expect(calendar.canEdit).toBe(true);
    expect(calendar.canRequestChange).toBe(false);

    const draft = await saveTutorAvailability(actor, {
      academicYearId: year.id,
      month: "2026-10",
      intent: "draft",
      dates: ["2026-10-01"],
    });
    expect(draft).toMatchObject({ status: "DRAFT", selectedCount: 1, submittedAt: null });

    const afterDraft = await getTutorAvailabilityCalendar(actor, {
      academicYearId: year.id,
      month: "2026-10",
    });
    expect(afterDraft.days[0]?.selected).toBe(true);
    expect(afterDraft.days[1]?.selected).toBe(false);
    expect(afterDraft.commitment).toMatchObject({ selectedSessions: 1, met: false, remaining: 1 });
    expect(afterDraft.canEdit).toBe(true);
    expect(afterDraft.canRequestChange).toBe(false);

    const updated = await saveTutorAvailability(actor, {
      academicYearId: year.id,
      month: "2026-10",
      intent: "draft",
      dates: ["2026-10-01", "2026-10-08", "2026-10-01"],
    });
    expect(updated.selectedCount).toBe(2);
    const afterUpdate = await getTutorAvailabilityCalendar(actor, {
      academicYearId: year.id,
      month: "2026-10",
    });
    expect(afterUpdate.commitment).toMatchObject({ selectedSessions: 2, met: true, remaining: 0 });

    expect(tutor.userId).toBe(actor.id);
  });

  it("validates selected dates, role access, membership and year state", async () => {
    const year = await makeYear("rules");
    const { tutor, actor } = await makeTutor("rules", year.id);
    const octoberSession = await makeSession(year.id, "2026-10-01");
    await makeSession(year.id, "2026-11-05");

    await expect(
      saveTutorAvailability(actor, {
        academicYearId: year.id,
        month: "2026-10",
        intent: "draft",
        dates: ["2026-11-05"],
      }),
    ).rejects.toBeInstanceOf(ValidationError);

    await expect(
      saveTutorAvailability(actor, {
        academicYearId: year.id,
        month: "2026-10",
        intent: "draft",
        dates: ["2026-10-02"],
      }),
    ).rejects.toBeInstanceOf(ValidationError);

    await expect(
      saveTutorAvailability(admin, {
        academicYearId: year.id,
        month: "2026-10",
        intent: "draft",
        dates: [],
      }),
    ).rejects.toBeInstanceOf(ForbiddenError);

    const roleOnlyUser = await createUser(admin, {
      displayName: "Tutor Role Only",
      email: `${prefix}role-only@example.com`,
      password: "tutor-password-1",
      roles: ["TUTOR"],
    });
    await expect(
      getTutorAvailabilityCalendar({ id: roleOnlyUser.id, roles: ["TUTOR"] }),
    ).rejects.toBeInstanceOf(NotFoundError);

    const otherYear = await makeYear("no-membership");
    const outsider = await makeTutor("outsider", "");
    await expect(
      saveTutorAvailability(outsider.actor, {
        academicYearId: otherYear.id,
        month: "2026-10",
        intent: "draft",
        dates: [],
      }),
    ).rejects.toBeInstanceOf(ForbiddenError);

    await removeTutorYearMembership(admin, {
      membershipId: (
        await prisma.tutorYearMembership.findUniqueOrThrow({
          where: {
            academicYearId_tutorProfileId: {
              academicYearId: year.id,
              tutorProfileId: tutor.id,
            },
          },
        })
      ).id,
    });
    await expect(
      getTutorAvailabilityCalendar(actor, { academicYearId: year.id, month: "2026-10" }),
    ).rejects.toBeInstanceOf(ForbiddenError);

    const draftYear = await makeYear("draft", { status: "DRAFT" });
    await makeSession(draftYear.id, "2026-10-01");
    const draftTutor = await makeTutor("draft-tutor", draftYear.id);
    await expect(
      saveTutorAvailability(draftTutor.actor, {
        academicYearId: draftYear.id,
        month: "2026-10",
        intent: "draft",
        dates: ["2026-10-01"],
      }),
    ).rejects.toBeInstanceOf(ForbiddenError);
    const draftCalendar = await getTutorAvailabilityCalendar(draftTutor.actor, {
      academicYearId: draftYear.id,
      month: "2026-10",
    });
    expect(draftCalendar.canEdit).toBe(false);

    const archivedYear = await makeYear("archived", { status: "ARCHIVED" });
    await makeSession(archivedYear.id, "2026-10-01");
    const archivedTutor = await makeTutor("archived-tutor", archivedYear.id);
    await expect(
      saveTutorAvailability(archivedTutor.actor, {
        academicYearId: archivedYear.id,
        month: "2026-10",
        intent: "submit",
        dates: [],
      }),
    ).rejects.toBeInstanceOf(ForbiddenError);
    expect(
      (
        await getTutorAvailabilityCalendar(archivedTutor.actor, {
          academicYearId: archivedYear.id,
          month: "2026-10",
        })
      ).canEdit,
    ).toBe(false);

    expect(octoberSession.id).toBeTruthy();
  });

  it("locks submitted availability and creates per-date availability change requests", async () => {
    const year = await makeYear("submit");
    const { actor } = await makeTutor("submit", year.id);
    await makeSession(year.id, "2026-10-01", "17:00", "18:30");
    await makeSession(year.id, "2026-10-01", "19:00", "21:00");
    await makeSession(year.id, "2026-10-08");
    await makeSession(year.id, "2026-10-15");

    await expect(
      requestAvailabilityChange(actor, {
        academicYearId: year.id,
        date: "2026-10-01",
        requestedAvailability: "false",
        leadAgreementConfirmed: true,
        reason: "Clash",
      }),
    ).rejects.toBeInstanceOf(ValidationError);

    await saveTutorAvailability(actor, {
      academicYearId: year.id,
      month: "2026-10",
      intent: "draft",
      dates: ["2026-10-01"],
    });
    const submitted = await saveTutorAvailability(actor, {
      academicYearId: year.id,
      month: "2026-10",
      intent: "submit",
      dates: ["2026-10-01", "2026-10-08"],
    });
    expect(submitted.status).toBe("SUBMITTED");
    expect(submitted.selectedCount).toBe(2);
    expect(submitted.submittedAt).toBeInstanceOf(Date);

    const calendar = await getTutorAvailabilityCalendar(actor, {
      academicYearId: year.id,
      month: "2026-10",
    });
    expect(calendar.submission?.status).toBe("SUBMITTED");
    expect(calendar.canEdit).toBe(false);
    expect(calendar.canRequestChange).toBe(true);

    await expect(
      saveTutorAvailability(actor, {
        academicYearId: year.id,
        month: "2026-10",
        intent: "draft",
        dates: ["2026-10-01"],
      }),
    ).rejects.toBeInstanceOf(ConflictError);

    const afterAttempt = await getTutorAvailabilityCalendar(actor, {
      academicYearId: year.id,
      month: "2026-10",
    });
    expect(afterAttempt.submission?.selectedCount).toBe(2);

    const removeRequest = await requestAvailabilityChange(actor, {
      academicYearId: year.id,
      date: "2026-10-01",
      requestedAvailability: "false",
      leadAgreementConfirmed: true,
      reason: "  Exam clash ",
    });
    expect(removeRequest).toMatchObject({
      academicYearId: year.id,
      date: "2026-10-01",
      requestedAvailability: false,
      reason: "Exam clash",
      status: "PENDING",
    });

    const addRequest = await requestAvailabilityChange(actor, {
      academicYearId: year.id,
      date: "2026-10-15",
      requestedAvailability: "true",
      reason: "Now free",
    });
    expect(addRequest.requestedAvailability).toBe(true);

    await expect(
      requestAvailabilityChange(actor, {
        academicYearId: year.id,
        date: "2026-10-08",
        requestedAvailability: "true",
        reason: "Already selected",
      }),
    ).rejects.toBeInstanceOf(ValidationError);

    await expect(
      requestAvailabilityChange(actor, {
        academicYearId: year.id,
        date: "2026-10-01",
        requestedAvailability: "false",
        leadAgreementConfirmed: true,
        reason: "Duplicate",
      }),
    ).rejects.toBeInstanceOf(ConflictError);

    await expect(
      requestAvailabilityChange(actor, {
        academicYearId: year.id,
        date: "2026-10-01",
        requestedAvailability: "false",
        leadAgreementConfirmed: true,
        reason: " ",
      }),
    ).rejects.toBeInstanceOf(ValidationError);

    await expect(
      requestAvailabilityChange(actor, {
        academicYearId: year.id,
        date: "2026-10-02",
        requestedAvailability: "true",
        reason: "No session",
      }),
    ).rejects.toBeInstanceOf(ValidationError);

    const pendingCalendar = await getTutorAvailabilityCalendar(actor, {
      academicYearId: year.id,
      month: "2026-10",
    });
    expect(pendingCalendar.days.find((day) => day.date === "2026-10-01")?.pendingRequest).toEqual({
      requestedAvailability: false,
    });
  });

  it("builds the admin overview counting available days and lists pending change requests", async () => {
    const year = await makeYear("overview", { settings: { tutorMinSessionsPerMonth: 2 } });
    await makeSession(year.id, "2026-10-01", "17:00", "18:30");
    await makeSession(year.id, "2026-10-01", "19:00", "21:00");
    await makeSession(year.id, "2026-10-08");

    const submittedTutor = await makeTutor("submitted", year.id);
    const belowTutor = await makeTutor("below", year.id);
    const noneTutor = await makeTutor("none", year.id);
    const draftTutor = await makeTutor("draft", year.id);

    await saveTutorAvailability(submittedTutor.actor, {
      academicYearId: year.id,
      month: "2026-10",
      intent: "submit",
      dates: ["2026-10-01", "2026-10-08"],
    });
    await saveTutorAvailability(belowTutor.actor, {
      academicYearId: year.id,
      month: "2026-10",
      intent: "submit",
      dates: ["2026-10-01"],
    });
    await saveTutorAvailability(draftTutor.actor, {
      academicYearId: year.id,
      month: "2026-10",
      intent: "draft",
      dates: ["2026-10-01", "2026-10-08"],
    });
    await requestAvailabilityChange(submittedTutor.actor, {
      academicYearId: year.id,
      date: "2026-10-01",
      requestedAvailability: "false",
      leadAgreementConfirmed: true,
      reason: "Need to step out",
    });

    const overview = await getAdminAvailabilityOverview(admin, {
      academicYearId: year.id,
      month: "2026-10",
    });
    expect(overview).not.toBeNull();
    if (!overview) return;

    expect(overview.minimumSessions).toBe(2);
    expect(overview.summary).toEqual({
      totalTutors: 4,
      submittedCount: 2,
      outstandingCount: 2,
      belowMinimumCount: 3,
    });

    const byId = new Map(overview.rows.map((row) => [row.tutorProfileId, row]));
    expect(byId.get(submittedTutor.tutor.id)).toMatchObject({
      submissionStatus: "SUBMITTED",
      selectedCount: 2,
      isOutstanding: false,
    });
    expect(byId.get(submittedTutor.tutor.id)?.selectedDates).toEqual(["2026-10-01", "2026-10-08"]);
    expect(overview.dates).toEqual(["2026-10-01", "2026-10-08"]);
    expect(overview.dateSummaries.find((item) => item.date === "2026-10-01")).toMatchObject({
      submittedAvailableCount: 2,
    });
    expect(byId.get(submittedTutor.tutor.id)?.commitment).toMatchObject({
      selectedSessions: 2,
      met: true,
    });
    expect(byId.get(belowTutor.tutor.id)?.commitment.met).toBe(false);
    expect(byId.get(noneTutor.tutor.id)).toMatchObject({
      submissionStatus: "NONE",
      selectedCount: 0,
      isOutstanding: true,
    });
    expect(byId.get(draftTutor.tutor.id)).toMatchObject({
      submissionStatus: "DRAFT",
      selectedCount: 2,
      isOutstanding: true,
    });
    expect(byId.get(draftTutor.tutor.id)?.commitment).toMatchObject({
      selectedSessions: 0,
      met: false,
    });

    const pending = await listPendingAvailabilityChangeRequests(admin);
    expect(
      pending.some(
        (request) =>
          request.date === "2026-10-01" &&
          request.academicYearId === year.id &&
          request.reason === "Need to step out",
      ),
    ).toBe(true);

    await expect(getAdminAvailabilityOverview(submittedTutor.actor)).rejects.toBeInstanceOf(
      ForbiddenError,
    );
    await expect(
      listPendingAvailabilityChangeRequests(submittedTutor.actor),
    ).rejects.toBeInstanceOf(ForbiddenError);

    const strictYear = await makeYear("strict", { settings: { tutorMinSessionsPerMonth: 3 } });
    await makeSession(strictYear.id, "2026-10-01");
    await makeSession(strictYear.id, "2026-10-08");
    const strictTutor = await makeTutor("strict-tutor", strictYear.id);
    await saveTutorAvailability(strictTutor.actor, {
      academicYearId: strictYear.id,
      month: "2026-10",
      intent: "submit",
      dates: ["2026-10-01"],
    });
    const strictOverview = await getAdminAvailabilityOverview(admin, {
      academicYearId: strictYear.id,
      month: "2026-10",
    });
    expect(strictOverview?.minimumSessions).toBe(3);
    expect(strictOverview?.rows[0]?.commitment).toMatchObject({
      met: false,
      remaining: 2,
    });
  });
});
