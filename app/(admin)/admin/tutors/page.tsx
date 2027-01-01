import type { Metadata } from "next";
import Link from "next/link";
import { AdminFilterForm } from "@/components/forms/admin-filter-form";
import { cardClass, inputClass, labelClass, primaryButtonClass } from "@/components/forms/styles";
import { listAcademicYears } from "@/src/modules/academic-years";
import { getAdminAvailabilityOverview } from "@/src/modules/availability";
import { listTutors, parseTutorFilters } from "@/src/modules/tutors";
import { requireRoleForPage } from "@/src/shared/auth/page-guards";
import { ROUTES } from "@/src/shared/navigation/routes";
import { formatMonthLabel } from "@/src/shared/time/calendar";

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
  const [tutors, years, overview] = await Promise.all([
    listTutors(actor, params),
    listAcademicYears(actor),
    getAdminAvailabilityOverview(actor, { academicYearId: filters.academicYearId }),
  ]);
  const availabilityByTutor = new Map(
    (overview?.rows ?? []).map((row) => [row.tutorProfileId, row]),
  );

  return (
    <section className="space-y-4">
      <div className="admin-list-tools admin-list-tools-pair">
        <div className="admin-page-head flex flex-wrap items-start justify-between gap-3">
          <div>
            <h1 className="page-title">Tutors</h1>
            <p className="page-help">
              Tutor profiles, academic-year participation
              {overview ? ` and ${formatMonthLabel(overview.month)} availability` : ""}.
            </p>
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
        <ul className="row-list">
          {tutors.map((tutor) => {
            const activeYears = tutor.memberships.filter(
              (membership) => membership.status === "ACTIVE",
            );
            const yearMeta =
              activeYears.length === 0
                ? "Not assigned to an academic year"
                : activeYears.map((membership) => membership.academicYearName).join(", ");
            const availability = availabilityByTutor.get(tutor.id);
            const availabilityMeta = !availability
              ? "Availability not listed for the selected year"
              : availability.submissionStatus === "NONE"
                ? "Not submitted"
                : availability.submissionStatus === "DRAFT"
                  ? `Draft. ${availability.selectedCount} ${availability.selectedCount === 1 ? "day" : "days"} selected`
                  : `Submitted. ${availability.selectedCount} ${availability.selectedCount === 1 ? "day" : "days"} selected`;
            return (
              <li key={tutor.id}>
                <Link href={`/admin/tutors/${tutor.id}`} className="session-row">
                  <div>
                    <strong>{tutor.displayName}</strong>
                    <span>
                      {tutor.email} · Contact: {tutor.contactNumber || "Not set"} · {yearMeta}
                    </span>
                    <span>{availabilityMeta}</span>
                  </div>
                  <span className="mark">
                    {availability
                      ? availability.submissionStatus === "NONE"
                        ? "Not submitted"
                        : availability.submissionStatus === "DRAFT"
                          ? "Draft"
                          : "Submitted"
                      : "Open"}
                  </span>
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
