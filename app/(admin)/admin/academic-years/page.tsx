import type { Metadata } from "next";
import Link from "next/link";
import { cardClass } from "@/components/forms/styles";
import { ACADEMIC_YEAR_STATUS_LABELS, listAcademicYears } from "@/src/modules/academic-years";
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
    <section className="space-y-4">
      <div>
        <h1 className="page-title">Academic years</h1>
        <p className="page-help">
          Create years and configure terms, settings, memberships and sessions.
        </p>
      </div>

      <CreateAcademicYearForm />

      <div>
        <h2 className="list-head">All academic years ({years.length})</h2>

        {years.length === 0 ? (
          <p className={`${cardClass} page-help`}>
            No academic years yet. Create the first one above.
          </p>
        ) : (
          <ul className="row-list">
            {years.map((year) => (
              <li key={year.id}>
                <Link href={`/admin/academic-years/${year.id}`} className="session-row">
                  <div>
                    <strong>{year.name}</strong>
                    <span>
                      {formatIsoDateRange(year.startDate, year.endDate)} · Capacity{" "}
                      {year.settings.sessionDefaultCapacity} · Tutor min{" "}
                      {year.settings.tutorMinSessionsPerMonth}/mo · Student min{" "}
                      {year.settings.studentMinSessions} · Attendance{" "}
                      {year.settings.attendanceRequiredPercentage}% · {year.counts.terms} terms ·{" "}
                      {year.counts.sessions} sessions · {year.counts.enrolments} students ·{" "}
                      {year.counts.tutorMemberships} tutors
                    </span>
                  </div>
                  <span className="mark">{ACADEMIC_YEAR_STATUS_LABELS[year.status]}</span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </div>
    </section>
  );
}
