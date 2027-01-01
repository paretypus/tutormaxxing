import type { Metadata } from "next";
import Link from "next/link";
import { cardClass } from "@/components/forms/styles";
import { SESSION_STATUS_LABELS } from "@/src/modules/sessions/domain/status";
import { getTutorUpcomingSessions } from "@/src/modules/attendance";
import { requireRoleForPage } from "@/src/shared/auth/page-guards";
import { isAppError } from "@/src/shared/errors/app-error";
import { ROUTES } from "@/src/shared/navigation/routes";
import { formatIsoDate, formatTimeRange } from "@/src/shared/time/calendar";

export const metadata: Metadata = {
  title: "Upcoming sessions",
};

function studentSummary(
  students: { name: string }[],
): string {
  if (students.length === 0) {
    return "No students assigned yet.";
  }
  return `${students.length} ${students.length === 1 ? "student" : "students"}: ${
    students.map((student) => student.name).join(", ")
  }`;
}

export default async function TutorUpcomingSessionsPage() {
  const actor = await requireRoleForPage("TUTOR");

  let sessions;
  try {
    sessions = await getTutorUpcomingSessions(actor);
  } catch (error) {
    if (isAppError(error)) {
      return (
        <section className="space-y-4">
          <h1 className="page-title">Upcoming Sessions</h1>
          <p className={`${cardClass} page-help`}>{error.message}</p>
        </section>
      );
    }
    throw error;
  }

  const nextSession = sessions[0] ?? null;
  const laterSessions = sessions.slice(1);

  return (
    <section className="space-y-4">
      <div>
        <h1 className="page-title">Upcoming Sessions</h1>
        <p className="page-help">Sessions you are assigned to tutor. Dates and times are shown in HKT.</p>
      </div>

      {sessions.length === 0 ? (
        <p className={`${cardClass} page-help`}>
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
        <>
          {nextSession ? (
            <div className="feature">
              <p className="board-when">
                {formatIsoDate(nextSession.date)}
                <br />
                {formatTimeRange(nextSession.startTime, nextSession.endTime)}
              </p>
              <p>
                {nextSession.className}. {studentSummary(nextSession.students)}
              </p>
              <Link href={`/tutor/sessions/${nextSession.sessionId}/log`} className="btn">
                Log session
              </Link>
              <Link
                href={`/tutor/sessions/${nextSession.sessionId}`}
                className="btn btn-soft"
              >
                View session
              </Link>
            </div>
          ) : null}

          {laterSessions.length > 0 ? (
            <>
              <p className="list-head">Later sessions</p>
              <div className="row-list">
                {laterSessions.map((session) => (
                  <Link
                    key={session.sessionId}
                    href={`/tutor/sessions/${session.sessionId}`}
                    className="session-row"
                  >
                    <div>
                      <strong>{formatIsoDate(session.date)}</strong>
                      <span>
                        {formatTimeRange(session.startTime, session.endTime)} · {session.className}.{" "}
                        {SESSION_STATUS_LABELS[session.status]}.
                      </span>
                    </div>
                    <span className="mark">Open</span>
                  </Link>
                ))}
              </div>
            </>
          ) : null}
        </>
      )}
    </section>
  );
}
