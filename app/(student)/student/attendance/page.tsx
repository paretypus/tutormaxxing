import type { Metadata } from "next";
import { AttendanceStatusBadge } from "@/components/attendance/attendance-status-badge";
import { cardClass } from "@/components/forms/styles";
import { getStudentAttendanceRecords } from "@/src/modules/attendance";
import { STUDENT_STATUS_LABELS } from "@/src/modules/students/domain/profile";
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
          <h1 className="text-2xl font-bold tracking-tight text-shine-royal">My Attendance</h1>
          <p className={`${cardClass} text-sm text-shine-charcoal/70`}>
            Your student profile is not set up yet. Contact a SHINE administrator.
          </p>
        </section>
      );
    }
    throw error;
  }

  return (
    <section className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-shine-royal">My Attendance</h1>
        <p className="mt-1 text-sm text-shine-charcoal/70">
          Attendance is measured per academic term. Cancelled sessions are excluded from the
          requirement; sessions added after a term starts keep their records but are excluded from
          the compliance calculation.
        </p>
      </div>

      {records.length === 0 ? (
        <p className={`${cardClass} text-sm text-shine-charcoal/70`}>
          You are not enrolled in an academic year yet.
        </p>
      ) : (
        records.map((record) => (
          <div key={record.enrolmentId} className={`space-y-5 ${cardClass}`}>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-lg font-semibold text-shine-charcoal">
                {record.academicYearName}
              </h2>
              <span className="rounded-full bg-shine-sky px-2.5 py-1 text-xs font-medium text-shine-royal">
                {STUDENT_STATUS_LABELS[record.enrolmentStatus]}
              </span>
            </div>

            {record.terms.length === 0 ? (
              <p className="text-sm text-shine-charcoal/70">No terms configured yet.</p>
            ) : (
              <div className="space-y-5">
                {record.terms.map((termRecord) => {
                  const { compliance } = termRecord;
                  return (
                    <div
                      key={termRecord.term.id}
                      className="space-y-3 rounded-xl border border-shine-sky bg-shine-mist/30 p-4"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div>
                          <h3 className="text-base font-semibold text-shine-charcoal">
                            {termRecord.term.name}
                          </h3>
                          <p className="text-xs text-shine-charcoal/60">
                            {formatIsoDate(termRecord.term.startDate)} –{" "}
                            {formatIsoDate(termRecord.term.endDate)}
                          </p>
                        </div>
                        <span
                          className={
                            compliance.meetsRequirement
                              ? "rounded-full bg-emerald-100 px-2.5 py-1 text-xs font-medium text-emerald-800"
                              : "rounded-full bg-amber-100 px-2.5 py-1 text-xs font-medium text-amber-900"
                          }
                        >
                          {compliance.meetsRequirement ? "Meets requirement" : "Below requirement"}
                        </span>
                      </div>

                      <div
                        className="h-2 w-full overflow-hidden rounded-full bg-shine-sky"
                        role="progressbar"
                        aria-valuenow={compliance.attendancePercentage}
                        aria-valuemin={0}
                        aria-valuemax={100}
                        aria-label={`${termRecord.term.name} attendance`}
                      >
                        <div
                          className="h-full rounded-full bg-shine-royal"
                          style={{
                            width: `${Math.min(100, compliance.attendancePercentage)}%`,
                          }}
                        />
                      </div>
                      <p className="text-sm text-shine-charcoal/80">
                        {compliance.attendancePercentage}% attendance ·{" "}
                        {compliance.attendedSessions} of {compliance.requiredAttendances} required
                        attendances ({compliance.eligibleSessions} eligible sessions, target{" "}
                        {record.requiredPercentage}%)
                      </p>

                      {termRecord.sessions.length === 0 ? (
                        <p className="text-sm text-shine-charcoal/70">
                          No sessions in this term yet.
                        </p>
                      ) : (
                        <ul className="divide-y divide-shine-sky">
                          {termRecord.sessions.map((session) => (
                            <li
                              key={session.sessionId}
                              className="flex flex-wrap items-center justify-between gap-2 py-2"
                            >
                              <div>
                                <p className="text-sm font-medium text-shine-charcoal">
                                  {formatIsoDate(session.date)} ·{" "}
                                  {formatTimeRange(session.startTime, session.endTime)}
                                </p>
                                {!session.includedInCompliance ? (
                                  <p className="text-xs text-shine-charcoal/60">
                                    Late-added session — excluded from compliance
                                  </p>
                                ) : null}
                              </div>
                              <AttendanceStatusBadge status={session.attendanceStatus} />
                            </li>
                          ))}
                        </ul>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        ))
      )}
    </section>
  );
}
