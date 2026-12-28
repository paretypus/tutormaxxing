import type { Metadata } from "next";
import { AcademicYearStatusBadge } from "@/components/academic-years/status-badge";
import { cardClass } from "@/components/forms/styles";
import { listAcademicYears } from "@/src/modules/academic-years";
import { requireRoleForPage } from "@/src/shared/auth/page-guards";
import { formatIsoDateRange } from "@/src/shared/time/calendar";

export const metadata: Metadata = {
  title: "My academic years",
};

export default async function StudentAcademicYearsPage() {
  const actor = await requireRoleForPage("STUDENT");
  const years = await listAcademicYears(actor);

  return (
    <section className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-shine-royal">My academic years</h1>
        <p className="mt-1 text-sm text-shine-charcoal/70">
          Read-only record of the academic years you participated in.
        </p>
      </div>

      {years.length === 0 ? (
        <p className={`${cardClass} text-sm text-shine-charcoal/70`}>
          You have not been added to any academic year yet. Contact a SHINE administrator.
        </p>
      ) : (
        <ul className="grid gap-4 md:grid-cols-2">
          {years.map((year) => (
            <li key={year.id} className={cardClass}>
              <div className="flex flex-wrap items-start justify-between gap-2">
                <h2 className="text-base font-semibold text-shine-charcoal">{year.name}</h2>
                <AcademicYearStatusBadge status={year.status} />
              </div>
              <p className="mt-2 text-sm text-shine-charcoal/70">
                {formatIsoDateRange(year.startDate, year.endDate)}
              </p>
              <p className="mt-2 text-xs text-shine-charcoal/60">Read-only historical record</p>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
