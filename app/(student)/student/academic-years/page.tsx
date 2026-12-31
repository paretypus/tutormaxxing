import type { Metadata } from "next";
import {
  ACADEMIC_YEAR_STATUS_LABELS,
  listAcademicYears,
} from "@/src/modules/academic-years";
import { requireRoleForPage } from "@/src/shared/auth/page-guards";
import { formatIsoDateRange } from "@/src/shared/time/calendar";

export const metadata: Metadata = {
  title: "My academic years",
};

export default async function StudentAcademicYearsPage() {
  const actor = await requireRoleForPage("STUDENT");
  const years = await listAcademicYears(actor);

  return (
    <section className="space-y-4">
      <div>
        <h1 className="page-title">My Academic Years</h1>
        <p className="page-help">Years you joined.</p>
      </div>

      {years.length === 0 ? (
        <p className="card page-help">
          You have not been added to any academic year yet. Contact a SHINE administrator.
        </p>
      ) : (
        <div className="row-list">
          {years.map((year) => (
            <div key={year.id} className="session-row">
              <div>
                <h2 className="m-0 text-base font-bold text-shine-charcoal">{year.name}</h2>
                <span>
                  {formatIsoDateRange(year.startDate, year.endDate)}.{" "}
                  {ACADEMIC_YEAR_STATUS_LABELS[year.status]}.
                </span>
              </div>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
