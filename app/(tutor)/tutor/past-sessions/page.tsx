import type { Metadata } from "next";
import Link from "next/link";
import { cardClass, secondaryButtonClass } from "@/components/forms/styles";
import { SessionStatusBadge } from "@/components/sessions/status-badge";
import { getTutorPastSessions } from "@/src/modules/attendance";
import { requireRoleForPage } from "@/src/shared/auth/page-guards";
import { isAppError } from "@/src/shared/errors/app-error";
import { formatIsoDate, formatTimeRange } from "@/src/shared/time/calendar";

export const metadata: Metadata = {
  title: "Past sessions",
};

export default async function TutorPastSessionsPage() {
  const actor = await requireRoleForPage("TUTOR");

  let sessions;
  try {
    sessions = await getTutorPastSessions(actor);
  } catch (error) {
    if (isAppError(error)) {
      return (
        <section className="space-y-4">
          <h1 className="text-2xl font-bold tracking-tight text-shine-royal">Past Sessions</h1>
          <p className={`${cardClass} text-sm text-shine-charcoal/70`}>{error.message}</p>
        </section>
      );
    }
    throw error;
  }

  return (
    <section className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-shine-royal">Past Sessions</h1>
        <p className="mt-1 text-sm text-shine-charcoal/70">
          Past sessions you tutored. You can still submit missing attendance or notes.
        </p>
      </div>

      {sessions.length === 0 ? (
        <p className={`${cardClass} text-sm text-shine-charcoal/70`}>No past sessions yet.</p>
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
                <div className="flex flex-wrap items-center gap-2">
                  {session.missingNotesCount > 0 ? (
                    <span className="rounded-full bg-amber-100 px-2.5 py-1 text-xs font-medium text-amber-900">
                      {session.missingNotesCount} log
                      {session.missingNotesCount === 1 ? "" : "s"}{" "}
                      {session.missingNotesCount === 1 ? "needs" : "need"} notes
                    </span>
                  ) : (
                    <span className="rounded-full bg-emerald-100 px-2.5 py-1 text-xs font-medium text-emerald-800">
                      Logs complete
                    </span>
                  )}
                  <SessionStatusBadge status={session.status} />
                </div>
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
                  className={secondaryButtonClass}
                >
                  {session.missingNotesCount > 0 ? "Complete log" : "Edit log"}
                </Link>
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
