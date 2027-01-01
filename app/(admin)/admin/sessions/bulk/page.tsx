import type { Metadata } from "next";
import Link from "next/link";
import { cardClass } from "@/components/forms/styles";
import { listAcademicYears, listClasses, listTerms } from "@/src/modules/academic-years";
import { requireRoleForPage } from "@/src/shared/auth/page-guards";
import { ROUTES } from "@/src/shared/navigation/routes";
import { BulkSessionForm, type BulkSessionYearOption } from "./bulk-session-form";

export const metadata: Metadata = {
  title: "Create multiple sessions",
};

export default async function BulkSessionsPage({
  searchParams,
}: {
  searchParams: Promise<{ yearId?: string | string[] }>;
}) {
  const params = await searchParams;
  const actor = await requireRoleForPage("ADMIN");
  const years = await listAcademicYears(actor);

  const options: BulkSessionYearOption[] = await Promise.all(
    years.map(async (year) => ({
      id: year.id,
      name: year.name,
      startDate: year.startDate,
      endDate: year.endDate,
      defaultCapacity: year.settings.sessionDefaultCapacity,
      terms: (await listTerms(actor, year.id)).map((term) => ({
        id: term.id,
        name: term.name,
      })),
      classes: (await listClasses(actor, year.id)).map((academicClass) => ({
        id: academicClass.id,
        name: academicClass.name,
      })),
    })),
  );

  const requestedYearId = Array.isArray(params.yearId) ? params.yearId[0] : params.yearId;
  const defaultYearId =
    requestedYearId && options.some((option) => option.id === requestedYearId)
      ? requestedYearId
      : options[0]?.id;

  return (
    <section className="space-y-6">
      <div>
        <Link
          href={ROUTES.adminSessions}
          className="text-sm font-medium text-shine-royal hover:underline"
        >
          ← Sessions
        </Link>
        <h1 className="page-title mt-2">Create multiple sessions</h1>
        <p className="mt-1 page-help">
          Pick a date range, weekdays and one or more time slots. Each matching date gets its own
          explicit session rows — nothing recurring is stored.
        </p>
      </div>

      {options.length === 0 ? (
        <div className={cardClass}>
          <p className="page-help">Create an academic year before scheduling sessions.</p>
          <Link
            href={ROUTES.adminAcademicYears}
            className="mt-2 inline-block text-sm font-medium text-shine-royal hover:underline"
          >
            Go to academic years
          </Link>
        </div>
      ) : (
        <BulkSessionForm years={options} defaultYearId={defaultYearId} />
      )}
    </section>
  );
}
