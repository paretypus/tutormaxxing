import type { Metadata } from "next";
import Link from "next/link";
import { cardClass } from "@/components/forms/styles";
import { listAcademicYears, listClasses, listTerms } from "@/src/modules/academic-years";
import { requireRoleForPage } from "@/src/shared/auth/page-guards";
import { ROUTES } from "@/src/shared/navigation/routes";
import { CreateSessionForm, type SessionYearOption } from "./create-session-form";

export const metadata: Metadata = {
  title: "Create session",
};

export default async function NewSessionPage({
  searchParams,
}: {
  searchParams: Promise<{ yearId?: string | string[] }>;
}) {
  const params = await searchParams;
  const actor = await requireRoleForPage("ADMIN");
  const years = await listAcademicYears(actor);

  const options: SessionYearOption[] = await Promise.all(
    years.map(async (year) => ({
      id: year.id,
      name: year.name,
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
        <h1 className="page-title mt-2">Create session</h1>
        <p className="mt-1 page-help">
          Sessions can be on any date and weekday, with multiple sessions on the same date.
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
        <CreateSessionForm years={options} defaultYearId={defaultYearId} />
      )}
    </section>
  );
}
