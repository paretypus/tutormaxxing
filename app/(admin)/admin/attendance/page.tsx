import type { Metadata } from "next";
import Link from "next/link";
import { cardClass } from "@/components/forms/styles";
import { SESSION_STATUS_LABELS } from "@/src/modules/sessions";
import { listAdminAttendanceSessions } from "@/src/modules/attendance";
import { requireRoleForPage } from "@/src/shared/auth/page-guards";
import { formatIsoDate, formatTimeRange } from "@/src/shared/time/calendar";

export const metadata: Metadata = {
  title: "Attendance & notes",
};

export default async function AdminAttendancePage() {
  const actor = await requireRoleForPage("ADMIN");
  const sessions = await listAdminAttendanceSessions(actor);

  return (
    <section className="space-y-4">
      <div>
        <h1 className="page-title">Attendance &amp; notes</h1>
        <p className="page-help">
          Session attendance summaries, admin overrides and missing tutor notes.
        </p>
      </div>

      {sessions.length === 0 ? (
        <p className={`${cardClass} page-help`}>No sessions have been created yet.</p>
      ) : (
        <ul className="row-list">
          {sessions.map((session) => (
            <li key={session.sessionId}>
              <Link href={`/admin/sessions/${session.sessionId}`} className="session-row">
                <div>
                  <strong>{formatIsoDate(session.date)}</strong>
                  <span>
                    {formatTimeRange(session.startTime, session.endTime)} ·{" "}
                    {session.academicYearName} · {session.pairedStudents} paired student
                    {session.pairedStudents === 1 ? "" : "s"} · Present {session.presentCount} ·
                    Absent {session.absentCount} · Not recorded {session.notRecordedCount}
                    {session.missingNotesCount > 0
                      ? ` · ${session.missingNotesCount} missing note${
                          session.missingNotesCount === 1 ? "" : "s"
                        }`
                      : ""}
                    {` · ${SESSION_STATUS_LABELS[session.status]}`}
                  </span>
                </div>
                <span className="mark">Open</span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
