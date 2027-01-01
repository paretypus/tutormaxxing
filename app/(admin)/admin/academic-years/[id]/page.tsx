import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { AcademicYearStatusBadge } from "@/components/academic-years/status-badge";
import { cardClass, secondaryButtonClass } from "@/components/forms/styles";
import { SessionStatusBadge } from "@/components/sessions/status-badge";
import { getAcademicYear, listClasses, listTerms } from "@/src/modules/academic-years";
import { listSessions } from "@/src/modules/sessions";
import { requireRoleForPage } from "@/src/shared/auth/page-guards";
import { isAppError } from "@/src/shared/errors/app-error";
import { ROUTES } from "@/src/shared/navigation/routes";
import { formatIsoDate, formatIsoDateRange, formatTimeRange } from "@/src/shared/time/calendar";
import { CreateClassForm, DeleteClassForm, RenameClassForm } from "./class-forms";
import { CreateTermForm, DeleteTermForm } from "./term-forms";
import { UpdateAcademicYearForm } from "./update-year-form";

export const metadata: Metadata = {
  title: "Academic year",
};

export default async function AdminAcademicYearDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const actor = await requireRoleForPage("ADMIN");

  let year;
  try {
    year = await getAcademicYear(actor, id);
  } catch (error) {
    if (isAppError(error) && error.status === 404) {
      notFound();
    }
    throw error;
  }

  const [terms, classes, sessions] = await Promise.all([
    listTerms(actor, id),
    listClasses(actor, id),
    listSessions(actor, { academicYearId: id }),
  ]);

  const sessionDates = Array.from(new Set(sessions.map((session) => session.date)));

  return (
    <section className="space-y-6">
      <div className="admin-page-head flex flex-wrap items-start justify-between gap-3">
        <div>
          <Link
            href={ROUTES.adminAcademicYears}
            className="text-sm font-medium text-shine-royal hover:underline"
          >
            ← Academic years
          </Link>
          <div className="mt-2 flex flex-wrap items-center gap-3">
            <h1 className="page-title">{year.name}</h1>
            <AcademicYearStatusBadge status={year.status} />
          </div>
          <p className="mt-1 page-help">
            {formatIsoDateRange(year.startDate, year.endDate)} · Timezone {year.timezone}
          </p>
        </div>
        <Link
          href={`${ROUTES.adminSessionsNew}?yearId=${year.id}`}
          className={`${secondaryButtonClass} admin-create-action`}
        >
          Create session
        </Link>
      </div>

      <UpdateAcademicYearForm
        academicYearId={year.id}
        name={year.name}
        startDate={year.startDate}
        endDate={year.endDate}
        status={year.status}
        settings={year.settings}
      />

      <div className={`space-y-3 ${cardClass}`}>
        <h2 className="text-lg font-semibold text-shine-charcoal">Participation</h2>
        <p className="page-help">
          {year.counts.enrolments} student enrolment{year.counts.enrolments === 1 ? "" : "s"} ·{" "}
          {year.counts.tutorMemberships} tutor membership
          {year.counts.tutorMemberships === 1 ? "" : "s"}
        </p>
        <div className="flex flex-wrap gap-4 text-sm font-medium">
          <Link
            href={`${ROUTES.adminStudents}?academicYearId=${year.id}`}
            className="text-shine-royal hover:underline"
          >
            View students in this year
          </Link>
          <Link
            href={`${ROUTES.adminTutors}?academicYearId=${year.id}`}
            className="text-shine-royal hover:underline"
          >
            View tutors in this year
          </Link>
        </div>
      </div>

      <div className={`space-y-4 ${cardClass}`}>
        <div>
          <h2 className="text-lg font-semibold text-shine-charcoal">Classes</h2>
          <p className="mt-1 page-help">
            Students are enrolled in a class. Sessions belong to a class, and pairing only offers
            students in that class.
          </p>
        </div>

        {classes.length === 0 ? (
          <p className="page-help">No classes configured yet.</p>
        ) : (
          <ul className="divide-y divide-shine-sky">
            {classes.map((academicClass) => (
              <li
                key={academicClass.id}
                className="flex flex-wrap items-start justify-between gap-3 py-3"
              >
                <div>
                  <p className="text-sm font-medium text-shine-charcoal">{academicClass.name}</p>
                  <p className="text-xs text-shine-charcoal/60">
                    {academicClass.sessionCount} session
                    {academicClass.sessionCount === 1 ? "" : "s"} · {academicClass.enrolmentCount}{" "}
                    student{academicClass.enrolmentCount === 1 ? "" : "s"}
                  </p>
                </div>
                <div className="flex flex-wrap items-end gap-3">
                  <RenameClassForm
                    academicYearId={year.id}
                    classId={academicClass.id}
                    className={academicClass.name}
                  />
                  {academicClass.sessionCount === 0 && academicClass.enrolmentCount === 0 ? (
                    <DeleteClassForm
                      academicYearId={year.id}
                      classId={academicClass.id}
                      className={academicClass.name}
                    />
                  ) : null}
                </div>
              </li>
            ))}
          </ul>
        )}

        <CreateClassForm academicYearId={year.id} />
      </div>

      <div className={`space-y-4 ${cardClass}`}>
        <div>
          <h2 className="text-lg font-semibold text-shine-charcoal">Terms</h2>
          <p className="mt-1 page-help">
            Terms must fall within the academic year and cannot overlap.
          </p>
        </div>

        {terms.length === 0 ? (
          <p className="page-help">No terms configured yet.</p>
        ) : (
          <ul className="divide-y divide-shine-sky">
            {terms.map((term) => (
              <li key={term.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
                <div>
                  <p className="text-sm font-medium text-shine-charcoal">{term.name}</p>
                  <p className="text-xs text-shine-charcoal/60">
                    {formatIsoDateRange(term.startDate, term.endDate)} · {term.sessionCount} session
                    {term.sessionCount === 1 ? "" : "s"}
                  </p>
                </div>
                <DeleteTermForm academicYearId={year.id} termId={term.id} termName={term.name} />
              </li>
            ))}
          </ul>
        )}

        <CreateTermForm academicYearId={year.id} />
      </div>

      <div className={`space-y-4 ${cardClass}`}>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-lg font-semibold text-shine-charcoal">Sessions</h2>
            <p className="mt-1 page-help">
              {sessions.length} configured session{sessions.length === 1 ? "" : "s"} in this year.
            </p>
          </div>
          <Link
            href={`${ROUTES.adminSessionsNew}?yearId=${year.id}`}
            className={secondaryButtonClass}
          >
            Create session
          </Link>
        </div>

        {sessions.length === 0 ? (
          <p className="page-help">No sessions scheduled yet. Create one to get started.</p>
        ) : (
          <div className="space-y-4">
            {sessionDates.map((date) => (
              <div key={date}>
                <h3 className="text-sm font-semibold text-shine-charcoal">{formatIsoDate(date)}</h3>
                <ul className="mt-2 space-y-2">
                  {sessions
                    .filter((session) => session.date === date)
                    .map((session) => (
                      <li key={session.id}>
                        <Link
                          href={`/admin/sessions/${session.id}`}
                          className="inset flex flex-wrap items-center justify-between gap-2"
                        >
                          <div>
                            <p className="text-sm font-medium text-shine-charcoal">
                              {formatTimeRange(session.startTime, session.endTime)}
                            </p>
                            <p className="text-xs text-shine-charcoal/60">
                              {session.className} · Capacity {session.capacity}
                              {session.termName ? ` · ${session.termName}` : ""}
                            </p>
                          </div>
                          <SessionStatusBadge status={session.status} />
                        </Link>
                      </li>
                    ))}
                </ul>
              </div>
            ))}
          </div>
        )}
      </div>
    </section>
  );
}
