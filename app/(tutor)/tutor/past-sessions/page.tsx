import type { Metadata } from "next";
import Link from "next/link";
import { cardClass } from "@/components/forms/styles";
import { getTutorPastSessions } from "@/src/modules/attendance";
import { requireRoleForPage } from "@/src/shared/auth/page-guards";
import { isAppError } from "@/src/shared/errors/app-error";
import { formatIsoDate, formatTimeRange } from "@/src/shared/time/calendar";

export const metadata: Metadata = {
  title: "Past sessions",
};

function notesMeta(missingNotesCount: number, studentCount: number): string {
  const students =
    studentCount === 1 ? "1 student" : `${studentCount} students`;
  if (missingNotesCount > 0) {
    return `${students}. ${missingNotesCount} log${missingNotesCount === 1 ? "" : "s"} ${
      missingNotesCount === 1 ? "needs" : "need"
    } notes`;
  }
  return `${students}. Logs complete`;
}

export default async function TutorPastSessionsPage() {
  const actor = await requireRoleForPage("TUTOR");

  let sessions;
  try {
    sessions = await getTutorPastSessions(actor);
  } catch (error) {
    if (isAppError(error)) {
      return (
        <section className="space-y-4">
          <h1 className="page-title">Past Sessions</h1>
          <p className={`${cardClass} page-help`}>{error.message}</p>
        </section>
      );
    }
    throw error;
  }

  return (
    <section className="space-y-4">
      <div>
        <h1 className="page-title">Past Sessions</h1>
        <p className="page-help">Open a session to read the notes or finish a missing log.</p>
      </div>

      {sessions.length === 0 ? (
        <p className={`${cardClass} page-help`}>No past sessions yet.</p>
      ) : (
        <div className="row-list">
          {sessions.map((session) => (
            <Link
              key={session.sessionId}
              href={`/tutor/sessions/${session.sessionId}`}
              className="session-row"
            >
              <div>
                <strong>{formatIsoDate(session.date)}</strong>
                <span>
                  {formatTimeRange(session.startTime, session.endTime)} · {session.className}.{" "}
                  {notesMeta(session.missingNotesCount, session.students.length)}
                </span>
              </div>
              <span className="mark">Open</span>
            </Link>
          ))}
        </div>
      )}
    </section>
  );
}
