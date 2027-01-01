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
import { createAcademicYear, type YearSettings } from "@/src/modules/academic-years";
import {
  addTutorYearMembership,
  createTutor,
  getTutor,
  listLinkableAccounts,
  listTutors,
  removeTutorYearMembership,
  updateTutor,
} from "@/src/modules/tutors";

const runId = randomUUID().slice(0, 8);
const prefix = `itest-t-${runId}-`;
const admin: Actor = { id: "itest-tutor-admin", roles: ["ADMIN"] };
const otherActor: Actor = { id: "itest-tutor-other", roles: ["STUDENT"] };

const defaultSettings: YearSettings = {
  sessionDefaultCapacity: 7,
  tutorMinSessionsPerMonth: 2,
  studentMinSessions: 2,
  attendanceRequiredPercentage: 80,
};

let counter = 0;

async function makeYear(label: string) {
  return createAcademicYear(admin, {
    name: `${prefix}year-${label}-${counter++}`,
    startDate: "2026-09-01",
    endDate: "2027-06-30",
    classNames: ["Default class"],
    settings: defaultSettings,
  });
}

async function cleanup() {
  await prisma.academicYear.deleteMany({ where: { name: { startsWith: prefix } } });
  await prisma.user.deleteMany({ where: { email: { startsWith: prefix } } });
}

describe("tutors module (PostgreSQL)", () => {
  afterAll(cleanup);

  it("creates a new tutor account and profile", async () => {
    const email = `${prefix}new-tutor@example.com`;
    const created = await createTutor(admin, {
      accountMode: "new",
      displayName: "  New Tutor  ",
      email: ` ${email.toUpperCase()} `,
      password: "tutor-password-1",
      contactNumber: " 555-0100 ",
    });

    expect(created.displayName).toBe("New Tutor");
    expect(created.email).toBe(email);
    expect(created.contactNumber).toBe("555-0100");

    const user = await prisma.user.findUniqueOrThrow({
      where: { id: created.userId },
      include: { roles: { include: { role: true } } },
    });
    expect(user.roles.map((link) => link.role.code)).toEqual(["TUTOR"]);
    expect(user.passwordHash).not.toBe("tutor-password-1");
    expect((await authenticateUser(email, "tutor-password-1"))?.id).toBe(created.userId);
  });

  it("links an existing Tutor account, including Admin + Tutor accounts", async () => {
    const email = `${prefix}admin-tutor@example.com`;
    const existing = await createUser(admin, {
      displayName: "Admin Tutor",
      email,
      password: "admin-tutor-password-1",
      roles: ["ADMIN", "TUTOR"],
    });

    const linked = await createTutor(admin, {
      accountMode: "existing",
      userId: existing.id,
      contactNumber: "555-0101",
    });
    expect(linked.userId).toBe(existing.id);
    expect(linked.displayName).toBe("Admin Tutor");

    const user = await prisma.user.findUniqueOrThrow({
      where: { id: existing.id },
      include: { roles: { include: { role: true } } },
    });
    expect(user.roles.map((link) => link.role.code).sort()).toEqual(["ADMIN", "TUTOR"]);

    await expect(
      createTutor(admin, {
        accountMode: "existing",
        userId: existing.id,
        contactNumber: "555-0102",
      }),
    ).rejects.toBeInstanceOf(ConflictError);
  });

  it("rejects duplicate emails, invalid input, non-admin actors and missing records", async () => {
    const email = `${prefix}dupe-tutor@example.com`;
    await createTutor(admin, {
      accountMode: "new",
      displayName: "Dupe Tutor",
      email,
      password: "tutor-password-1",
      contactNumber: "555-0103",
    });

    await expect(
      createTutor(admin, {
        accountMode: "new",
        displayName: "Dupe Tutor 2",
        email,
        password: "tutor-password-1",
        contactNumber: "555-0104",
      }),
    ).rejects.toBeInstanceOf(ConflictError);

    await expect(
      createTutor(admin, {
        accountMode: "new",
        displayName: "",
        email: "bad",
        password: "short",
        contactNumber: "",
      }),
    ).rejects.toBeInstanceOf(ValidationError);

    await expect(
      createTutor(otherActor, {
        accountMode: "new",
        displayName: "Nope",
        email: `${prefix}nope@example.com`,
        password: "tutor-password-1",
        contactNumber: "555-0105",
      }),
    ).rejects.toBeInstanceOf(ForbiddenError);

    await expect(getTutor(admin, "missing-id")).rejects.toBeInstanceOf(NotFoundError);
  });

  it("updates tutor name and contact number", async () => {
    const created = await createTutor(admin, {
      accountMode: "new",
      displayName: "Original Name",
      email: `${prefix}update-tutor@example.com`,
      password: "tutor-password-1",
      contactNumber: "555-0106",
    });

    const updated = await updateTutor(admin, {
      tutorProfileId: created.id,
      displayName: "Updated Name",
      contactNumber: "555-0199",
    });
    expect(updated.displayName).toBe("Updated Name");
    expect(updated.contactNumber).toBe("555-0199");

    const user = await prisma.user.findUniqueOrThrow({ where: { id: created.userId } });
    expect(user.displayName).toBe("Updated Name");
  });

  it("manages year memberships, reactivation and tutor filtering", async () => {
    const yearA = await makeYear("membership-a");
    const yearB = await makeYear("membership-b");
    const tutor = await createTutor(admin, {
      accountMode: "new",
      displayName: "Fellow Filter",
      email: `${prefix}filter-tutor@example.com`,
      password: "tutor-password-1",
      contactNumber: "555-7777",
    });
    const otherTutor = await createTutor(admin, {
      accountMode: "new",
      displayName: "Other Tutor",
      email: `${prefix}other-tutor@example.com`,
      password: "tutor-password-1",
      contactNumber: "555-8888",
    });
    await addTutorYearMembership(admin, {
      tutorProfileId: otherTutor.id,
      academicYearId: yearB.id,
    });

    const membership = await addTutorYearMembership(admin, {
      tutorProfileId: tutor.id,
      academicYearId: yearA.id,
    });
    expect(membership.status).toBe("ACTIVE");

    await expect(
      addTutorYearMembership(admin, { tutorProfileId: tutor.id, academicYearId: yearA.id }),
    ).rejects.toBeInstanceOf(ConflictError);

    const byYear = await listTutors(admin, { academicYearId: yearA.id });
    expect(byYear.map((item) => item.id)).toContain(tutor.id);
    expect(byYear.map((item) => item.id)).not.toContain(otherTutor.id);

    const bySearch = await listTutors(admin, { search: "555-7777" });
    expect(bySearch.map((item) => item.id)).toContain(tutor.id);

    await removeTutorYearMembership(admin, { membershipId: membership.id });
    const afterRemoval = await getTutor(admin, tutor.id);
    expect(afterRemoval.memberships.find((item) => item.id === membership.id)?.status).toBe(
      "INACTIVE",
    );
    const filteredAfterRemoval = await listTutors(admin, { academicYearId: yearA.id });
    expect(filteredAfterRemoval.map((item) => item.id)).not.toContain(tutor.id);

    const reactivated = await addTutorYearMembership(admin, {
      tutorProfileId: tutor.id,
      academicYearId: yearA.id,
    });
    expect(reactivated.id).toBe(membership.id);
    expect(reactivated.status).toBe("ACTIVE");
  });

  it("lists unlinked Tutor accounts and forbids non-admin access", async () => {
    const tutorEmail = `${prefix}linkable@example.com`;
    const adminEmail = `${prefix}admin-only@example.com`;
    const existing = await createUser(admin, {
      displayName: "Linkable User",
      email: tutorEmail,
      password: "linkable-password-1",
      roles: ["TUTOR"],
    });
    const adminOnly = await createUser(admin, {
      displayName: "Admin Only",
      email: adminEmail,
      password: "admin-only-password-1",
      roles: ["ADMIN"],
    });

    const before = await listLinkableAccounts(admin);
    expect(before.map((account) => account.id)).toContain(existing.id);
    expect(before.map((account) => account.id)).not.toContain(adminOnly.id);

    await expect(
      createTutor(admin, {
        accountMode: "existing",
        userId: adminOnly.id,
        contactNumber: "555-9001",
      }),
    ).rejects.toBeInstanceOf(ValidationError);

    await createTutor(admin, {
      accountMode: "existing",
      userId: existing.id,
      contactNumber: "555-9000",
    });

    const after = await listLinkableAccounts(admin);
    expect(after.map((account) => account.id)).not.toContain(existing.id);

    await expect(listLinkableAccounts(otherActor)).rejects.toBeInstanceOf(ForbiddenError);
    await expect(listTutors(otherActor)).rejects.toBeInstanceOf(ForbiddenError);
  });
});
