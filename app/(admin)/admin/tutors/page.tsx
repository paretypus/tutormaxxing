import type { Metadata } from "next";
import Link from "next/link";
import { AdminFilterForm } from "@/components/forms/admin-filter-form";
import { cardClass, inputClass, labelClass, primaryButtonClass } from "@/components/forms/styles";
import { listAcademicYears } from "@/src/modules/academic-years";
import { listTutors, parseTutorFilters } from "@/src/modules/tutors";
import { requireRoleForPage } from "@/src/shared/auth/page-guards";
import { ROUTES } from "@/src/shared/navigation/routes";

export const metadata: Metadata = {
  title: "Tutors",
};

export default async function AdminTutorsPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const params = await searchParams;
  const actor = await requireRoleForPage("ADMIN");
  const filters = parseTutorFilters(params);
  const activeFilterCount = [filters.search, filters.academicYearId].filter(Boolean).length;
  const [tutors, years] = await Promise.all([listTutors(actor, params), listAcademicYears(actor)]);

  return (
    <section className="space-y-6">
      <div className="admin-list-tools admin-list-tools-pair">
        <div className="admin-page-head flex flex-wrap items-start justify-between gap-3">
          <div>
            <h1 className="page-title">Tutors</h1>
            <p className="mt-1 page-help">Tutor profiles and academic-year participation.</p>
          </div>
          <Link
            href={ROUTES.adminTutorsNew}
            className={`${primaryButtonClass} admin-create-action`}
          >
            Create tutor
          </Link>
        </div>

        <AdminFilterForm
          desktopClassName={`grid gap-3 sm:grid-cols-3 ${cardClass}`}
          activeCount={activeFilterCount}
        >
          <div className="space-y-1.5 sm:col-span-2">
            <label htmlFor="tutor-search" className={labelClass}>
              Search
            </label>
            <input
              id="tutor-search"
              name="search"
              type="search"
              placeholder="Name, email or contact number"
              defaultValue={filters.search ?? ""}
              className={inputClass}
            />
          </div>
          <div className="space-y-1.5">
            <label htmlFor="tutor-filter-year" className={labelClass}>
              Academic year
            </label>
            <select
              id="tutor-filter-year"
              name="academicYearId"
              defaultValue={filters.academicYearId ?? ""}
              className={inputClass}
            >
              <option value="">All years</option>
              {years.map((year) => (
                <option key={year.id} value={year.id}>
                  {year.name}
                </option>
              ))}
            </select>
          </div>
          <div className="flex items-end gap-2 sm:col-span-3">
            <button type="submit" className={primaryButtonClass}>
              Apply filters
            </button>
            <Link
              href={ROUTES.adminTutors}
              className="px-2 py-2.5 text-sm font-medium text-shine-royal hover:underline"
            >
              Reset
            </Link>
          </div>
        </AdminFilterForm>
      </div>

      {tutors.length === 0 ? (
        <p className={`${cardClass} page-help`}>No tutors match the current filters.</p>
      ) : (
        <ul className="grid gap-4 md:grid-cols-2">
          {tutors.map((tutor) => {
            const activeYears = tutor.memberships.filter(
              (membership) => membership.status === "ACTIVE",
            );
            return (
              <li key={tutor.id} className={cardClass}>
                <Link
                  href={`/admin/tutors/${tutor.id}`}
                  className="text-base font-semibold text-shine-royal hover:underline"
                >
                  {tutor.displayName}
                </Link>
                <p className="mt-1 page-help">{tutor.email}</p>
                <p className="mt-1 page-help">Contact: {tutor.contactNumber || "Not set"}</p>
                <div className="mt-3 flex flex-wrap gap-1.5">
                  {activeYears.length === 0 ? (
                    <span className="text-xs text-shine-charcoal/60">
                      Not assigned to an academic year
                    </span>
                  ) : (
                    activeYears.map((membership) => (
                      <span
                        key={membership.id}
                        className="rounded-full bg-shine-sky px-2.5 py-1 text-xs font-medium text-shine-royal"
                      >
                        {membership.academicYearName}
                      </span>
                    ))
                  )}
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
