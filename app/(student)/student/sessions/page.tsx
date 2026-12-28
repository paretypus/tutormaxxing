import type { Metadata } from "next";
import { cardClass } from "@/components/forms/styles";
import { SessionStatusBadge } from "@/components/sessions/status-badge";
import { getStudentSessions } from "@/src/modules/attendance";
import { requireRoleForPage } from "@/src/shared/auth/page-guards";
import { isAppError } from "@/src/shared/errors/app-error";
import { formatIsoDate, formatTimeRange } from "@/src/shared/time/calendar";

export const metadata: Metadata = {
  title: "My sessions",
};

export default async function StudentSessionsPage() {
  const actor = await requireRoleForPage("STUDENT");

  let data: Awaited<ReturnType<typeof getStudentSessions>>;
  try {
    data = await getStudentSessions(actor);
  } catch (error) {
    if (isAppError(error)) {
      return (
        <section className="space-y-4">
          <h1 className="text-2xl font-bold tracking-tight text-shine-royal">My Sessions</h1>
          <p className={`${cardClass} text-sm text-shine-charcoal/70`}>
            Your student profile is not set up yet. Contact a SHINE administrator.
          </p>
        </section>
      );
    }
    throw error;
  }

  const upcoming = data.sessions.filter(
    (session) => session.date >= data.today && session.status !== "CANCELLED",
  );
  const past = data.sessions.filter(
    (session) => session.date < data.today || session.status === "CANCELLED",
  );

  function renderList(title: string, sessions: typeof data.sessions, emptyMessage: string) {
    return (
      <div className="space-y-3">
        <h2 className="text-lg font-semibold text-shine-charcoal">{title}</h2>
        {sessions.length === 0 ? (
          <p className={`${cardClass} text-sm text-shine-charcoal/70`}>{emptyMessage}</p>
        ) : (
          <ul className="space-y-3">
            {sessions.map((session) => (
              <li
                key={session.sessionId}
                className={`flex flex-wrap items-start justify-between gap-2 ${cardClass}`}
              >
                <div>
                  <p className="text-sm font-semibold text-shine-charcoal">
                    {formatIsoDate(session.date)} ·{" "}
                    {formatTimeRange(session.startTime, session.endTime)}
                  </p>
                  <p className="mt-1 text-xs text-shine-charcoal/60">
                    {session.academicYearName} · Tutor: {session.tutorName}
                  </p>
                </div>
                <SessionStatusBadge status={session.status} />
              </li>
            ))}
          </ul>
        )}
      </div>
    );
  }

  return (
    <section className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-shine-royal">My Sessions</h1>
        <p className="mt-1 text-sm text-shine-charcoal/70">
          Your assigned tutoring sessions. Tutor notes are private and not shown here.
        </p>
      </div>
      {renderList("Upcoming", upcoming, "No upcoming sessions yet.")}
      {renderList("Past", past, "No past sessions yet.")}
    </section>
  );
}
