import type { Metadata } from "next";
import Link from "next/link";
import {
  getStudentAttendanceRecords,
  getStudentProfileSummary,
  getStudentSessions,
} from "@/src/modules/attendance";
import { ENGLISH_LEVEL_LABELS, STUDENT_STATUS_LABELS } from "@/src/modules/students/domain/profile";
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
        <p className="page-help">
          {profile.studentName} · {profile.grade} · {ENGLISH_LEVEL_LABELS[profile.englishLevel]}
        </p>
      </div>

      {nextSession ? (
        <div className="feature">
          <div className="flex flex-wrap gap-2">
            <span className="chip">{formatIsoDate(nextSession.date)}</span>
            <span className="chip">
              {formatTimeRange(nextSession.startTime, nextSession.endTime)}
            </span>
          </div>
          <div className="feature-inner">
            <h2 className="page-title">Your next session</h2>
            <p className="page-help">{nextSession.academicYearName}</p>
            <p className="page-help">Assigned tutor: {nextSession.tutorName}</p>
            <div style={{ marginTop: 14 }}>
              <Link href={ROUTES.studentSessions} className="btn">
                See session details
              </Link>
            </div>
          </div>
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

      <div className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="m-0 text-[1.05rem] font-bold tracking-[-0.02em]">Attendance progress</h2>
          <Link href={ROUTES.studentAttendance} className="font-bold">
            My Attendance
          </Link>
        </div>

        {attendanceRecords.length === 0 ? (
          <p className="card page-help">You are not enrolled in an academic year yet.</p>
        ) : (
          attendanceRecords.map((record) => (
            <div key={record.enrolmentId} className="card space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="m-0 text-[1.05rem] font-bold">{record.academicYearName}</h3>
                <span className="chip chip-sky">{STUDENT_STATUS_LABELS[record.enrolmentStatus]}</span>
              </div>
              {record.terms.length === 0 ? (
                <p className="page-help">No terms configured yet.</p>
              ) : (
                <ul className="m-0 list-none space-y-4 p-0">
                  {record.terms.map((termRecord) => {
                    const { compliance } = termRecord;
                    return (
                      <li key={termRecord.term.id} className="space-y-2">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <p className="m-0 font-bold">{termRecord.term.name}</p>
                          <span
                            className={
                              compliance.meetsRequirement ? "chip chip-sky" : "chip"
                            }
                          >
                            {compliance.meetsRequirement
                              ? "Meets requirement"
                              : "Below requirement"}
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
                        <p className="page-help">
                          {compliance.attendancePercentage}% attendance ·{" "}
                          {compliance.attendedSessions} of {compliance.requiredAttendances} required
                          attendances ({compliance.eligibleSessions} eligible sessions, target{" "}
                          {record.requiredPercentage}%)
                        </p>
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>
          ))
        )}
      </div>
    </section>
  );
}
