import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { cardClass } from "@/components/forms/styles";
import { listAcademicYears } from "@/src/modules/academic-years";
import { getTutor } from "@/src/modules/tutors";
import { requireRoleForPage } from "@/src/shared/auth/page-guards";
import { isAppError } from "@/src/shared/errors/app-error";
import { ROUTES } from "@/src/shared/navigation/routes";
import { formatBusinessDate } from "@/src/shared/time/format";
import { AddTutorYearMembershipForm, RemoveTutorYearMembershipForm } from "./membership-forms";
import { UpdateTutorForm } from "./update-tutor-form";

export const metadata: Metadata = {
  title: "Tutor",
};

export default async function AdminTutorDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const actor = await requireRoleForPage("ADMIN");

  let tutor;
  try {
    tutor = await getTutor(actor, id);
  } catch (error) {
    if (isAppError(error) && error.status === 404) {
      notFound();
    }
    throw error;
  }

  const years = await listAcademicYears(actor);
  const activeMemberships = tutor.memberships.filter(
    (membership) => membership.status === "ACTIVE",
  );
  const availableYears = years.filter(
    (year) => !activeMemberships.some((membership) => membership.academicYearId === year.id),
  );

  return (
    <section className="space-y-6">
      <div>
        <Link
          href={ROUTES.adminTutors}
          className="text-sm font-medium text-shine-royal hover:underline"
        >
          ← Tutors
        </Link>
        <h1 className="mt-2 text-2xl font-bold tracking-tight text-shine-royal">
          {tutor.displayName}
        </h1>
        <p className="mt-1 text-sm text-shine-charcoal/70">{tutor.email}</p>
      </div>

      <UpdateTutorForm
        tutorProfileId={tutor.id}
        displayName={tutor.displayName}
        contactNumber={tutor.contactNumber}
      />

      <div className={`space-y-4 ${cardClass}`}>
        <div>
          <h2 className="text-lg font-semibold text-shine-charcoal">Academic years</h2>
          <p className="mt-1 text-sm text-shine-charcoal/70">
            Tutors only see academic years they are active members of.
          </p>
        </div>

        {activeMemberships.length === 0 ? (
          <p className="text-sm text-shine-charcoal/70">Not assigned to any academic year yet.</p>
        ) : (
          <ul className="divide-y divide-shine-sky">
            {activeMemberships.map((membership) => (
              <li
                key={membership.id}
                className="flex flex-wrap items-center justify-between gap-3 py-3"
              >
                <div>
                  <Link
                    href={`/admin/academic-years/${membership.academicYearId}`}
                    className="text-sm font-medium text-shine-royal hover:underline"
                  >
                    {membership.academicYearName}
                  </Link>
                  <p className="text-xs text-shine-charcoal/60">
                    Joined {formatBusinessDate(membership.joinedAt)}
                  </p>
                </div>
                <RemoveTutorYearMembershipForm
                  tutorProfileId={tutor.id}
                  membershipId={membership.id}
                  academicYearName={membership.academicYearName}
                />
              </li>
            ))}
          </ul>
        )}

        <AddTutorYearMembershipForm
          tutorProfileId={tutor.id}
          availableYears={availableYears.map((year) => ({ id: year.id, name: year.name }))}
        />
      </div>

      <div className="rounded-2xl border border-shine-sky bg-white p-5 text-sm text-shine-charcoal/70 shadow-sm">
        Availability and monthly commitment progress will appear here in Milestone 4. Pairing
        history will appear in Milestone 5.
      </div>
    </section>
  );
}
