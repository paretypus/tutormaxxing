import type { Metadata } from "next";
import Link from "next/link";
import {
  getStudentAttendanceRecords,
  getStudentProfileSummary,
  getStudentSessions,
} from "@/src/modules/attendance";
import { requireRoleForPage } from "@/src/shared/auth/page-guards";
import { isAppError } from "@/src/shared/errors/app-error";
import { ROUTES } from "@/src/shared/navigation/routes";
import { formatIsoDate, formatTimeRange } from "@/src/shared/time/calendar";

export const metadata: Metadata = {
  title: "Student dashboard",
};

export default async function StudentDashboardPage() {
  const actor = await requireRoleForPage("STUDENT");

  let profile;
  let attendanceRecords;
  let sessionsData;
  try {
    [profile, attendanceRecords, sessionsData] = await Promise.all([
      getStudentProfileSummary(actor),
      getStudentAttendanceRecords(actor),
      getStudentSessions(actor),
    ]);
  } catch (error) {
    if (isAppError(error)) {
      return (
        <section className="space-y-4">
          <h1 className="page-title">Student dashboard</h1>
          <p className="card page-help">
            Your student profile is not set up yet. Contact a SHINE administrator.
          </p>
        </section>
      );
    }
    throw error;
  }

  const today = sessionsData.today;
  const upcoming = sessionsData.sessions.filter(
    (session) => session.date >= today && session.status !== "CANCELLED",
  );
  const nextSession = upcoming[0] ?? null;

  return (
    <section className="space-y-4">
      <div>
        <h1 className="page-title">Student dashboard</h1>
        <p className="page-help">{profile.studentName}</p>
      </div>

      {nextSession ? (
        <div className="feature">
          <p className="board-when">
            {formatIsoDate(nextSession.date)}
            <br />
            {formatTimeRange(nextSession.startTime, nextSession.endTime)}
          </p>
          <p>Assigned tutor: {nextSession.tutorName}</p>
          <Link href={ROUTES.studentSessions} className="btn">
            Open session
          </Link>
        </div>
      ) : (
        <div className="card">
          <h2 className="page-title">No upcoming session yet</h2>
          <p className="page-help">
            Check{" "}
            <Link href={ROUTES.studentSessions} className="font-bold">
              My Sessions
            </Link>{" "}
            for past sessions.
          </p>
        </div>
      )}

      {attendanceRecords.length === 0 ? (
        <p className="card page-help">You are not enrolled in an academic year yet.</p>
      ) : (
        <div className="row-list">
          {attendanceRecords.flatMap((record) =>
            record.terms.length === 0
              ? [
                  <p key={record.enrolmentId} className="card page-help">
                    No terms configured yet.
                  </p>,
                ]
              : record.terms.map((termRecord) => {
                  const { compliance } = termRecord;
                  return (
                    <div key={termRecord.term.id} className="card attend">
                      <div className="attend-top">
                        <strong>{termRecord.term.name} attendance</strong>
                        <span className="mark">
                          {compliance.meetsRequirement ? "Meets requirement" : "Below requirement"}
                        </span>
                      </div>
                      <p>
                        {compliance.attendancePercentage}% attendance ·{" "}
                        {compliance.attendedSessions} of {compliance.requiredAttendances} required
                        attendances ({compliance.eligibleSessions} eligible sessions, target{" "}
                        {record.requiredPercentage}%)
                      </p>
                      <div
                        className="bar"
                        role="progressbar"
                        aria-valuenow={compliance.attendancePercentage}
                        aria-valuemin={0}
                        aria-valuemax={100}
                        aria-label={`${termRecord.term.name} attendance`}
                      >
                        <span
                          style={{
                            width: `${Math.min(100, compliance.attendancePercentage)}%`,
                          }}
                        />
                      </div>
                    </div>
                  );
                }),
          )}
        </div>
      )}
    </section>
  );
}
