import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { cardClass } from "@/components/forms/styles";
import { listAcademicYears } from "@/src/modules/academic-years";
import { getAdminTutorAvailabilityCalendar } from "@/src/modules/availability";
import { getTutor } from "@/src/modules/tutors";
import { requireRoleForPage } from "@/src/shared/auth/page-guards";
import { isAppError } from "@/src/shared/errors/app-error";
import { ROUTES } from "@/src/shared/navigation/routes";
import { formatIsoDate, formatMonthLabel, formatTimeRange } from "@/src/shared/time/calendar";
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

  const [years, calendar] = await Promise.all([
    listAcademicYears(actor),
    getAdminTutorAvailabilityCalendar(actor, tutor.id),
  ]);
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
        <h1 className="page-title mt-2">{tutor.displayName}</h1>
        <p className="mt-1 page-help">{tutor.email}</p>
      </div>

      <UpdateTutorForm
        tutorProfileId={tutor.id}
        displayName={tutor.displayName}
        contactNumber={tutor.contactNumber}
      />

      <div className={`space-y-4 ${cardClass}`}>
        <div>
          <h2 className="text-lg font-semibold text-shine-charcoal">Academic years</h2>
          <p className="mt-1 page-help">
            Tutors only see academic years they are active members of.
          </p>
        </div>

        {activeMemberships.length === 0 ? (
          <p className="page-help">Not assigned to any academic year yet.</p>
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

      <div className={`space-y-4 ${cardClass}`}>
        <div>
          <h2 className="text-lg font-semibold text-shine-charcoal">Availability</h2>
          {calendar ? (
            <p className="mt-1 page-help">
              {calendar.year.name} · {formatMonthLabel(calendar.month)}.{" "}
              {calendar.submission?.status === "SUBMITTED"
                ? "Submitted"
                : calendar.submission?.status === "DRAFT"
                  ? "Draft. Not submitted"
                  : "Not submitted"}
              . {calendar.commitment.selectedSessions} / {calendar.minimumSessions} available days.
            </p>
          ) : (
            <p className="mt-1 page-help">
              Assign this tutor to an academic year to see availability.
            </p>
          )}
        </div>
        {calendar ? (
          calendar.days.length === 0 ? (
            <p className="page-help">No sessions are configured for this month.</p>
          ) : (
            <ul className="row-list">
              {calendar.days.map((day) => (
                <li key={day.date}>
                  <div className="session-row">
                    <div>
                      <strong>{formatIsoDate(day.date)}</strong>
                      <span>
                        {day.sessions
                          .map(
                            (session) =>
                              `${formatTimeRange(session.startTime, session.endTime)} (${session.className})`,
                          )
                          .join(", ")}
                      </span>
                    </div>
                    <span className="mark">{day.selected ? "Available" : "Not marked"}</span>
                  </div>
                </li>
              ))}
            </ul>
          )
        ) : null}
      </div>
    </section>
  );
}
