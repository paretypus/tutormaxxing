import type { Metadata } from "next";
import { AttendanceStatusBadge } from "@/components/attendance/attendance-status-badge";
import { cardClass } from "@/components/forms/styles";
import { getStudentAttendanceRecords } from "@/src/modules/attendance";
import { requireRoleForPage } from "@/src/shared/auth/page-guards";
import { isAppError } from "@/src/shared/errors/app-error";
import { formatIsoDate, formatTimeRange } from "@/src/shared/time/calendar";

export const metadata: Metadata = {
  title: "My attendance",
};

export default async function StudentAttendancePage() {
  const actor = await requireRoleForPage("STUDENT");

  let records;
  try {
    records = await getStudentAttendanceRecords(actor);
  } catch (error) {
    if (isAppError(error)) {
      return (
        <section className="space-y-4">
          <h1 className="page-title">My Attendance</h1>
          <p className={`${cardClass} page-help`}>
            Your student profile is not set up yet. Contact a SHINE administrator.
          </p>
        </section>
      );
    }
    throw error;
  }

  return (
    <section className="space-y-4">
      <div>
        <h1 className="page-title">My Attendance</h1>
        <p className="page-help">
          Attendance is measured per academic term. Cancelled sessions are excluded from the
          requirement.
        </p>
      </div>

      {records.length === 0 ? (
        <p className={`${cardClass} page-help`}>
          You are not enrolled in an academic year yet.
        </p>
      ) : (
        records.map((record) => (
          <div key={record.enrolmentId} className="space-y-4">
            <p className="page-help">{record.academicYearName}</p>

            {record.terms.length === 0 ? (
              <p className={`${cardClass} page-help`}>No terms configured yet.</p>
            ) : (
              record.terms.map((termRecord) => {
                const { compliance } = termRecord;
                const absentSessions = Math.max(
                  0,
                  compliance.eligibleSessions - compliance.attendedSessions,
                );
                return (
                  <div key={termRecord.term.id} className="space-y-3">
                    <div className={`${cardClass} attend`}>
                      <div className="attend-top">
                        <strong>{termRecord.term.name}</strong>
                        <span className="mark">
                          {compliance.meetsRequirement ? "On track" : "Below requirement"}
                        </span>
                      </div>
                      <p>
                        {compliance.attendedSessions} of {compliance.eligibleSessions} sessions
                        attended. Target is {record.requiredPercentage}%.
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
                      <p>
                        {compliance.meetsRequirement
                          ? `You have met the ${record.requiredPercentage}% target.`
                          : `You need ${compliance.requiredAttendances} attended sessions to meet the ${record.requiredPercentage}% target.`}
                        {absentSessions > 0
                          ? ` ${absentSessions} ${absentSessions === 1 ? "session is" : "sessions are"} marked absent.`
                          : ""}
                      </p>
                    </div>

                    {termRecord.sessions.length === 0 ? (
                      <p className={`${cardClass} page-help`}>No sessions in this term yet.</p>
                    ) : (
                      <>
                        <p className="list-head">{termRecord.term.name} sessions</p>
                        <div className="grid gap-3">
                          {termRecord.sessions.map((session) => (
                            <div key={session.sessionId} className="session-row">
                              <div>
                                <strong>{formatIsoDate(session.date)}</strong>
                                <span>
                                  {formatTimeRange(session.startTime, session.endTime)}
                                  {!session.includedInCompliance
                                    ? ". Late-added session, excluded from the requirement."
                                    : ""}
                                </span>
                              </div>
                              <AttendanceStatusBadge status={session.attendanceStatus} />
                            </div>
                          ))}
                        </div>
                      </>
                    )}
                  </div>
                );
              })
            )}
          </div>
        ))
      )}
    </section>
  );
}
