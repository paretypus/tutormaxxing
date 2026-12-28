import type { Metadata } from "next";
import Link from "next/link";
import { cardClass, primaryButtonClass, secondaryButtonClass } from "@/components/forms/styles";
import { SessionStatusBadge } from "@/components/sessions/status-badge";
import { getTutorUpcomingSessions } from "@/src/modules/attendance";
import { requireRoleForPage } from "@/src/shared/auth/page-guards";
import { isAppError } from "@/src/shared/errors/app-error";
import { ROUTES } from "@/src/shared/navigation/routes";
import { formatIsoDate, formatTimeRange } from "@/src/shared/time/calendar";

export const metadata: Metadata = {
  title: "Upcoming sessions",
};

export default async function TutorUpcomingSessionsPage() {
  const actor = await requireRoleForPage("TUTOR");

  let sessions;
  try {
    sessions = await getTutorUpcomingSessions(actor);
  } catch (error) {
    if (isAppError(error)) {
      return (
        <section className="space-y-4">
          <h1 className="text-2xl font-bold tracking-tight text-shine-royal">Upcoming Sessions</h1>
          <p className={`${cardClass} text-sm text-shine-charcoal/70`}>{error.message}</p>
        </section>
      );
    }
    throw error;
  }

  return (
    <section className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-shine-royal">Upcoming Sessions</h1>
        <p className="mt-1 text-sm text-shine-charcoal/70">
          Sessions you are assigned to tutor. Dates and times are shown in HKT.
        </p>
      </div>

      {sessions.length === 0 ? (
        <p className={`${cardClass} text-sm text-shine-charcoal/70`}>
          No upcoming sessions assigned yet. Check{" "}
          <Link
            href={ROUTES.tutorPastSessions}
            className="font-medium text-shine-royal hover:underline"
          >
            Past Sessions
          </Link>{" "}
          for previous sessions.
        </p>
      ) : (
        <ul className="space-y-4">
          {sessions.map((session) => (
            <li key={session.sessionId} className={`space-y-3 ${cardClass}`}>
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <p className="text-base font-semibold text-shine-charcoal">
                    {formatIsoDate(session.date)}
                  </p>
                  <p className="mt-1 text-sm text-shine-charcoal/70">
                    {formatTimeRange(session.startTime, session.endTime)} ·{" "}
                    {session.academicYearName}
                  </p>
                </div>
                <SessionStatusBadge status={session.status} />
              </div>
              <p className="text-sm text-shine-charcoal/80">
                Students:{" "}
                {session.students.length === 0
                  ? "None assigned"
                  : session.students.map((student) => student.name).join(", ")}
              </p>
              <div className="flex flex-wrap gap-2">
                <Link
                  href={`/tutor/sessions/${session.sessionId}`}
                  className={secondaryButtonClass}
                >
                  View session
                </Link>
                <Link
                  href={`/tutor/sessions/${session.sessionId}/log`}
                  className={primaryButtonClass}
                >
                  Log session
                </Link>
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
