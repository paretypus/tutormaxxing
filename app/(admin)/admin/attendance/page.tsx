import type { Metadata } from "next";
import Link from "next/link";
import { cardClass } from "@/components/forms/styles";
import { SessionStatusBadge } from "@/components/sessions/status-badge";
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
    <section className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-shine-royal">
          Attendance &amp; notes
        </h1>
        <p className="mt-1 text-sm text-shine-charcoal/70">
          Session attendance summaries, admin overrides and missing tutor notes.
        </p>
      </div>

      {sessions.length === 0 ? (
        <p className={`${cardClass} text-sm text-shine-charcoal/70`}>
          No sessions have been created yet.
        </p>
      ) : (
        <ul className="space-y-3">
          {sessions.map((session) => (
            <li key={session.sessionId} className={`space-y-2 ${cardClass}`}>
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <Link
                    href={`/admin/sessions/${session.sessionId}`}
                    className="text-base font-semibold text-shine-royal hover:underline"
                  >
                    {formatIsoDate(session.date)}
                  </Link>
                  <p className="mt-1 text-sm text-shine-charcoal/70">
                    {formatTimeRange(session.startTime, session.endTime)} ·{" "}
                    {session.academicYearName}
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  {session.missingNotesCount > 0 ? (
                    <span className="rounded-full bg-amber-100 px-2.5 py-1 text-xs font-medium text-amber-900">
                      {session.missingNotesCount} missing note
                      {session.missingNotesCount === 1 ? "" : "s"}
                    </span>
                  ) : null}
                  <SessionStatusBadge status={session.status} />
                </div>
              </div>
              <p className="text-sm text-shine-charcoal/70">
                {session.pairedStudents} paired student
                {session.pairedStudents === 1 ? "" : "s"} · Present {session.presentCount} · Absent{" "}
                {session.absentCount} · Not recorded {session.notRecordedCount}
              </p>
              <Link
                href={`/admin/sessions/${session.sessionId}`}
                className="inline-block text-sm font-medium text-shine-royal hover:underline"
              >
                Open session attendance &amp; notes →
              </Link>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
