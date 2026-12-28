import type { Metadata } from "next";
import Link from "next/link";
import { AcademicYearStatusBadge } from "@/components/academic-years/status-badge";
import { cardClass } from "@/components/forms/styles";
import { listAcademicYears } from "@/src/modules/academic-years";
import { requireRoleForPage } from "@/src/shared/auth/page-guards";
import { formatIsoDateRange } from "@/src/shared/time/calendar";
import { CreateAcademicYearForm } from "./create-year-form";

export const metadata: Metadata = {
  title: "Academic years",
};

export default async function AdminAcademicYearsPage() {
  const actor = await requireRoleForPage("ADMIN");
  const years = await listAcademicYears(actor);

  return (
    <section className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-shine-royal">Academic years</h1>
        <p className="mt-1 text-sm text-shine-charcoal/70">
          Create years and configure terms, settings, memberships and sessions.
        </p>
      </div>

      <CreateAcademicYearForm />

      <div className="space-y-3">
        <h2 className="text-lg font-semibold text-shine-charcoal">
          All academic years ({years.length})
        </h2>

        {years.length === 0 ? (
          <p className={`${cardClass} text-sm text-shine-charcoal/70`}>
            No academic years yet. Create the first one above.
          </p>
        ) : (
          <ul className="grid gap-4 md:grid-cols-2">
            {years.map((year) => (
              <li key={year.id} className={cardClass}>
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <Link
                    href={`/admin/academic-years/${year.id}`}
                    className="text-base font-semibold text-shine-royal hover:underline"
                  >
                    {year.name}
                  </Link>
                  <AcademicYearStatusBadge status={year.status} />
                </div>
                <p className="mt-2 text-sm text-shine-charcoal/70">
                  {formatIsoDateRange(year.startDate, year.endDate)}
                </p>
                <p className="mt-2 text-xs text-shine-charcoal/60">
                  Capacity {year.settings.sessionDefaultCapacity} · Tutor min{" "}
                  {year.settings.tutorMinSessionsPerMonth}/mo · Student min{" "}
                  {year.settings.studentMinSessions} · Attendance{" "}
                  {year.settings.attendanceRequiredPercentage}%
                </p>
                <p className="mt-2 text-xs text-shine-charcoal/60">
                  {year.counts.terms} terms · {year.counts.sessions} sessions ·{" "}
                  {year.counts.enrolments} students · {year.counts.tutorMemberships} tutors
                </p>
              </li>
            ))}
          </ul>
        )}
      </div>
    </section>
  );
}
