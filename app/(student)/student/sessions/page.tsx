import type { Metadata } from "next";
import Link from "next/link";
import {
  ATTENDANCE_STATUS_LABELS,
  getStudentAttendanceRecords,
  getStudentSessions,
} from "@/src/modules/attendance";
import { ROUTES } from "@/src/shared/navigation/routes";
import { SESSION_STATUS_LABELS } from "@/src/modules/sessions";
import { requireRoleForPage } from "@/src/shared/auth/page-guards";
import { isAppError } from "@/src/shared/errors/app-error";
import { formatIsoDate, formatTimeRange } from "@/src/shared/time/calendar";

export const metadata: Metadata = {
  title: "My sessions",
};

export default async function StudentSessionsPage() {
  const actor = await requireRoleForPage("STUDENT");

  let data: Awaited<ReturnType<typeof getStudentSessions>>;
  let attendanceRecords: Awaited<ReturnType<typeof getStudentAttendanceRecords>>;
  try {
    [data, attendanceRecords] = await Promise.all([
      getStudentSessions(actor),
      getStudentAttendanceRecords(actor),
    ]);
  } catch (error) {
    if (isAppError(error)) {
      return (
        <section className="space-y-4">
          <h1 className="page-title">My Sessions</h1>
          <p className="card page-help">
            Your student profile is not set up yet. Contact a SHINE administrator.
          </p>
        </section>
      );
    }
    throw error;
  }

  const attendanceBySession = new Map(
    attendanceRecords.flatMap((record) =>
      record.terms.flatMap((termRecord) =>
        termRecord.sessions.map((session) => [session.sessionId, session.attendanceStatus] as const),
      ),
    ),
  );

  const upcoming = data.sessions.filter(
    (session) => session.date >= data.today && session.status !== "CANCELLED",
  );
  const nextSession = upcoming[0] ?? null;
  const otherSessions = data.sessions.filter(
    (session) => session.sessionId !== nextSession?.sessionId,
  );
  const yearNames = [...new Set(data.sessions.map((session) => session.academicYearName))];
  const help =
    yearNames.length === 1
      ? `Your sessions for ${yearNames[0]}.`
      : "Your assigned tutoring sessions. Tutor notes are private and not shown here.";

  function sessionMark(session: (typeof data.sessions)[number]) {
    if (session.status === "CANCELLED") {
      return SESSION_STATUS_LABELS.CANCELLED;
    }
    const attendance = attendanceBySession.get(session.sessionId);
    if (attendance) {
      return ATTENDANCE_STATUS_LABELS[attendance];
    }
    if (session.date < data.today || session.status === "COMPLETED") {
      return "Not recorded";
    }
    return "Open";
  }

  function sessionMeta(session: (typeof data.sessions)[number]) {
    const attendance = attendanceBySession.get(session.sessionId);
    const parts = [
      formatTimeRange(session.startTime, session.endTime),
      session.tutorName,
      session.academicYearName,
      session.className,
    ];
    if (attendance) {
      parts.push(ATTENDANCE_STATUS_LABELS[attendance]);
    }
    if (session.status === "CANCELLED") {
      parts.push(SESSION_STATUS_LABELS.CANCELLED);
    }
    return `${parts.join(". ")}.`;
  }

  return (
    <section className="space-y-4">
      <div>
        <h1 className="page-title">My Sessions</h1>
        <p className="page-help">{help}</p>
      </div>

      {data.sessions.length === 0 ? (
        <p className="card page-help">No sessions assigned yet.</p>
      ) : (
        <>
          {nextSession ? (
            <section className="feature">
              <p className="board-when">
                {formatIsoDate(nextSession.date)}
                <br />
                {formatTimeRange(nextSession.startTime, nextSession.endTime)}
              </p>
              <p>Tutor: {nextSession.tutorName}</p>
              <Link href={ROUTES.studentSessions} className="btn">
                Open session
              </Link>
            </section>
          ) : (
            <p className="card page-help">No upcoming sessions yet.</p>
          )}

          {otherSessions.length === 0 ? null : (
            <div>
              <p className="list-head">Other sessions</p>
              <div className="row-list">
                {otherSessions.map((session) => (
                  <div key={session.sessionId} className="session-row">
                    <div>
                      <strong>{formatIsoDate(session.date)}</strong>
                      <span>{sessionMeta(session)}</span>
                    </div>
                    <span className="mark">{sessionMark(session)}</span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </>
      )}
    </section>
  );
}
