import { afterAll, describe, expect, it } from "vitest";
import { randomUUID } from "node:crypto";
import { prisma } from "@/src/shared/database/prisma";
import {
  ConflictError,
  ForbiddenError,
  NotFoundError,
  ValidationError,
} from "@/src/shared/errors/app-error";
import { authenticateUser, createUser, type Actor } from "@/src/modules/identity";
import {
  createAcademicYear,
  createClass,
  getAcademicYear,
  type YearSettings,
} from "@/src/modules/academic-years";
import { defaultClassId } from "../helpers/academic-class";
import { createSession } from "@/src/modules/sessions";
import { createTutor } from "@/src/modules/tutors";
import {
  addEnrolment,
  changeEnrolmentClass,
  createStudent,
  discontinueEnrolment,
  evaluateStudentStatusOnConfirmedAttendance,
  getStudent,
  listLinkableStudentAccounts,
  listStudents,
  updateStudent,
} from "@/src/modules/students";

const runId = randomUUID().slice(0, 8);
const prefix = `itest-s-${runId}-`;
const admin: Actor = { id: "itest-student-admin", roles: ["ADMIN"] };
const otherActor: Actor = { id: "itest-student-tutor", roles: ["TUTOR"] };

let counter = 0;

async function makeYear(label: string, settings?: Partial<YearSettings>) {
  const year = await createAcademicYear(admin, {
    name: `${prefix}year-${label}-${counter++}`,
    startDate: "2026-09-01",
    endDate: "2027-06-30",
    classNames: ["Default class"],
    ...(settings
      ? {
          settings: {
            sessionDefaultCapacity: 7,
            tutorMinSessionsPerMonth: 2,
            studentMinSessions: 2,
            attendanceRequiredPercentage: 80,
            ...settings,
          },
        }
      : {}),
  });
  return year;
}

function studentInput(label: string, overrides: Record<string, unknown> = {}) {
  return {
    name: `${prefix}${label}`,
    grade: "Form 2",
    school: "Bright Academy",
    phone: "555-0100",
    englishLevel: "FUNCTIONAL_ENGLISH",
    guardianName: "Parent Chan",
    guardianContact: "555-0200",
    depositStatus: "Paid",
    ...overrides,
  };
}

async function cleanup() {
  await prisma.academicYear.deleteMany({ where: { name: { startsWith: prefix } } });
  await prisma.studentProfile.deleteMany({ where: { name: { startsWith: prefix } } });
  await prisma.user.deleteMany({ where: { email: { startsWith: prefix } } });
}

describe("students module (PostgreSQL)", () => {
  afterAll(cleanup);

  it("creates a persistent profile without a login and starts enrolments as Trial", async () => {
    const year = await makeYear("no-login");
    const created = await createStudent(admin, studentInput("no-login"));

    expect(created.userId).toBeNull();
    expect(created.loginEmail).toBeNull();
    expect(created.grade).toBe("Form 2");
    expect(created.englishLevel).toBe("FUNCTIONAL_ENGLISH");
    expect(created.guardianName).toBe("Parent Chan");

    const enrolment = await addEnrolment(admin, {
      studentProfileId: created.id,
      academicYearId: year.id,
      classId: await defaultClassId(year.id),
    });
    expect(enrolment.status).toBe("TRIAL");
    expect(enrolment.academicYearName).toBe(year.name);

    const fetched = await getStudent(admin, created.id);
    expect(fetched.enrolments).toHaveLength(1);
    expect(fetched.enrolments[0]?.status).toBe("TRIAL");
  });

  it("creates a student login account when email and password are provided", async () => {
    const email = `${prefix}login-student@example.com`;
    const created = await createStudent(
      admin,
      studentInput("login", {
        loginEmail: `  ${email.toUpperCase()} `,
        loginPassword: "student-password-1",
      }),
    );

    expect(created.userId).not.toBeNull();
    expect(created.loginEmail).toBe(email);

    const user = await prisma.user.findUniqueOrThrow({
      where: { id: created.userId ?? "" },
      include: { roles: { include: { role: true } } },
    });
    expect(user.roles.map((link) => link.role.code)).toContain("STUDENT");
    expect(user.passwordHash).not.toBe("student-password-1");

    const authenticated = await authenticateUser(email, "student-password-1");
    expect(authenticated?.id).toBe(created.userId);
  });

  it("links an existing Student account", async () => {
    const email = `${prefix}link-student@example.com`;
    const existing = await createUser(admin, {
      displayName: "Linked Student",
      email,
      password: "student-password-1",
      roles: ["STUDENT"],
    });

    const linked = await createStudent(
      admin,
      studentInput("linked", {
        accountMode: "existing",
        userId: existing.id,
      }),
    );
    expect(linked.userId).toBe(existing.id);
    expect(linked.loginEmail).toBe(email);

    const user = await prisma.user.findUniqueOrThrow({
      where: { id: existing.id },
      include: { roles: { include: { role: true } }, studentProfile: true },
    });
    expect(user.roles.map((link) => link.role.code)).toContain("STUDENT");
    expect(user.studentProfile?.id).toBe(linked.id);

    const linkable = await listLinkableStudentAccounts(admin);
    expect(linkable.some((account) => account.id === existing.id)).toBe(false);

    await expect(
      createStudent(
        admin,
        studentInput("linked-again", {
          accountMode: "existing",
          userId: existing.id,
        }),
      ),
    ).rejects.toBeInstanceOf(ConflictError);
  });

  it("validates login pairing and rejects duplicate login emails", async () => {
    await expect(
      createStudent(
        admin,
        studentInput("mismatch", { loginEmail: `${prefix}mismatch@example.com` }),
      ),
    ).rejects.toBeInstanceOf(ValidationError);

    const email = `${prefix}dupe@example.com`;
    await createStudent(
      admin,
      studentInput("dupe1", { loginEmail: email, loginPassword: "student-password-1" }),
    );
    await expect(
      createStudent(
        admin,
        studentInput("dupe2", { loginEmail: email, loginPassword: "student-password-1" }),
      ),
    ).rejects.toBeInstanceOf(ConflictError);
  });

  it("updates profile fields and clears optional values", async () => {
    const created = await createStudent(admin, studentInput("update"));
    const updated = await updateStudent(admin, {
      studentProfileId: created.id,
      name: `${prefix}updated`,
      grade: "Form 3",
      school: "New School",
      phone: "",
      englishLevel: "EMI",
      guardianName: "",
      guardianContact: "",
      depositStatus: "Pending",
    });

    expect(updated.name).toBe(`${prefix}updated`);
    expect(updated.grade).toBe("Form 3");
    expect(updated.phone).toBeNull();
    expect(updated.englishLevel).toBe("EMI");
    expect(updated.guardianName).toBeNull();
    expect(updated.depositStatus).toBe("Pending");
  });

  it("enforces one enrolment per year, year-specific statuses and discontinuation", async () => {
    const student = await createStudent(admin, studentInput("enrol"));
    const yearA = await makeYear("enrol-a");
    const yearB = await makeYear("enrol-b");

    const enrolmentA = await addEnrolment(admin, {
      studentProfileId: student.id,
      academicYearId: yearA.id,
      classId: await defaultClassId(yearA.id),
    });
    await expect(
      addEnrolment(admin, {
        studentProfileId: student.id,
        academicYearId: yearA.id,
        classId: await defaultClassId(yearA.id),
      }),
    ).rejects.toBeInstanceOf(ConflictError);

    const enrolmentB = await addEnrolment(admin, {
      studentProfileId: student.id,
      academicYearId: yearB.id,
      classId: await defaultClassId(yearB.id),
    });
    expect(enrolmentB.status).toBe("TRIAL");

    const discontinued = await discontinueEnrolment(admin, { enrolmentId: enrolmentA.id });
    expect(discontinued.status).toBe("DISCONTINUED");

    const fetched = await getStudent(admin, student.id);
    const byYear = new Map(fetched.enrolments.map((item) => [item.academicYearId, item.status]));
    expect(byYear.get(yearA.id)).toBe("DISCONTINUED");
    expect(byYear.get(yearB.id)).toBe("TRIAL");
  });

  it("filters students by search, grade, English level, year and status", async () => {
    const year = await makeYear("filter");
    const alpha = await createStudent(
      admin,
      studentInput("alpha", {
        grade: "Form 4",
        englishLevel: "EMI",
        school: "Harbour School",
      }),
    );
    const beta = await createStudent(
      admin,
      studentInput("beta", { grade: "Form 1", englishLevel: "BASIC", school: "Mountain School" }),
    );
    await addEnrolment(admin, {
      studentProfileId: alpha.id,
      academicYearId: year.id,
      classId: await defaultClassId(year.id),
    });
    const betaEnrolment = await addEnrolment(admin, {
      studentProfileId: beta.id,
      academicYearId: year.id,
      classId: await defaultClassId(year.id),
    });
    await discontinueEnrolment(admin, { enrolmentId: betaEnrolment.id });

    const search = await listStudents(admin, { search: "harbour" });
    expect(search.map((item) => item.id)).toContain(alpha.id);
    expect(search.map((item) => item.id)).not.toContain(beta.id);

    const emi = await listStudents(admin, { englishLevel: "EMI", academicYearId: year.id });
    expect(emi.map((item) => item.id)).toEqual([alpha.id]);

    const discontinued = await listStudents(admin, {
      academicYearId: year.id,
      status: "DISCONTINUED",
    });
    expect(discontinued.map((item) => item.id)).toEqual([beta.id]);

    const grade = await listStudents(admin, { grade: "form 4" });
    expect(grade.map((item) => item.id)).toContain(alpha.id);
    expect(grade.map((item) => item.id)).not.toContain(beta.id);
  });

  it("reads activation thresholds from academic-year settings", async () => {
    const year = await makeYear("threshold", { studentMinSessions: 3 });
    const fetched = await getAcademicYear(admin, year.id);

    expect(
      evaluateStudentStatusOnConfirmedAttendance({
        currentStatus: "TRIAL",
        confirmedAttendances: fetched.settings.studentMinSessions - 1,
        studentMinSessions: fetched.settings.studentMinSessions,
      }),
    ).toBe("TRIAL");
    expect(
      evaluateStudentStatusOnConfirmedAttendance({
        currentStatus: "TRIAL",
        confirmedAttendances: fetched.settings.studentMinSessions,
        studentMinSessions: fetched.settings.studentMinSessions,
      }),
    ).toBe("ACTIVE");
  });

  it("forbids non-admin mutations and admin reads", async () => {
    const student = await createStudent(admin, studentInput("forbidden"));
    const year = await makeYear("forbidden");

    await expect(createStudent(otherActor, studentInput("nope"))).rejects.toBeInstanceOf(
      ForbiddenError,
    );
    await expect(
      updateStudent(otherActor, {
        studentProfileId: student.id,
        name: "Hacked",
        grade: "Form 1",
        school: "X",
        englishLevel: "BASIC",
      }),
    ).rejects.toBeInstanceOf(ForbiddenError);
    await expect(
      addEnrolment(otherActor, {
        studentProfileId: student.id,
        academicYearId: year.id,
        classId: await defaultClassId(year.id),
      }),
    ).rejects.toBeInstanceOf(ForbiddenError);
    await expect(getStudent(otherActor, student.id)).rejects.toBeInstanceOf(ForbiddenError);
    await expect(listStudents(otherActor)).rejects.toBeInstanceOf(ForbiddenError);
    await expect(getStudent(admin, "missing-id")).rejects.toBeInstanceOf(NotFoundError);
  });

  it("requires a class on enrolment and blocks class changes after confirmed pairings", async () => {
    const year = await makeYear("class-change");
    const otherClass = await createClass(admin, { academicYearId: year.id, name: "8PM Class" });
    const student = await createStudent(admin, studentInput("class-change"));

    await expect(
      addEnrolment(admin, { studentProfileId: student.id, academicYearId: year.id }),
    ).rejects.toBeInstanceOf(ValidationError);

    const enrolment = await addEnrolment(admin, {
      studentProfileId: student.id,
      academicYearId: year.id,
      classId: await defaultClassId(year.id),
    });
    const moved = await changeEnrolmentClass(admin, {
      enrolmentId: enrolment.id,
      classId: otherClass.id,
    });
    expect(moved.className).toBe("8PM Class");

    const tutor = await createTutor(admin, {
      accountMode: "new",
      displayName: `${prefix}class-tutor`,
      email: `${prefix}class-tutor@example.com`,
      password: "tutor-password-1",
      contactNumber: "555-0108",
    });
    const session = await createSession(admin, {
      academicYearId: year.id,
      classId: otherClass.id,
      termId: null,
      date: "2026-10-01",
      startTime: "19:00",
      endTime: "21:00",
      status: "PLANNED",
    });
    const creator = await prisma.user.findFirstOrThrow({
      where: { email: process.env.SEED_ADMIN_EMAIL ?? "admin@shine.local" },
    });
    await prisma.sessionAssignment.create({
      data: {
        sessionId: session.id,
        studentEnrolmentId: enrolment.id,
        tutorProfileId: tutor.id,
        status: "CONFIRMED",
        createdByUserId: creator.id,
      },
    });
    await expect(
      changeEnrolmentClass(admin, {
        enrolmentId: enrolment.id,
        classId: await defaultClassId(year.id),
      }),
    ).rejects.toBeInstanceOf(ValidationError);

    await discontinueEnrolment(admin, { enrolmentId: enrolment.id });
    await prisma.sessionAssignment.deleteMany({ where: { sessionId: session.id } });
    await expect(
      changeEnrolmentClass(admin, {
        enrolmentId: enrolment.id,
        classId: await defaultClassId(year.id),
      }),
    ).rejects.toBeInstanceOf(ValidationError);
  });

  it("filters students by class", async () => {
    const year = await makeYear("class-filter");
    const evening = await createClass(admin, { academicYearId: year.id, name: "8PM Class" });
    const morningStudent = await createStudent(admin, studentInput("class-filter-a"));
    const eveningStudent = await createStudent(admin, studentInput("class-filter-b"));
    await addEnrolment(admin, {
      studentProfileId: morningStudent.id,
      academicYearId: year.id,
      classId: await defaultClassId(year.id),
    });
    await addEnrolment(admin, {
      studentProfileId: eveningStudent.id,
      academicYearId: year.id,
      classId: evening.id,
    });

    const filtered = await listStudents(admin, {
      academicYearId: year.id,
      classId: evening.id,
    });
    expect(filtered.map((student) => student.id)).toEqual([eveningStudent.id]);
  });
});
