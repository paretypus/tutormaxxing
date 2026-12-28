import type { Metadata } from "next";
import Link from "next/link";
import { cardClass } from "@/components/forms/styles";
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
          <h1 className="text-2xl font-bold tracking-tight text-shine-royal">Student dashboard</h1>
          <p className={`${cardClass} text-sm text-shine-charcoal/70`}>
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
    <section className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-shine-royal">Student dashboard</h1>
        <p className="mt-1 text-sm text-shine-charcoal/70">
          {profile.studentName} · {profile.grade} · {ENGLISH_LEVEL_LABELS[profile.englishLevel]}
        </p>
      </div>

      <div className={`space-y-3 ${cardClass}`}>
        <div className="flex flex-wrap items-start justify-between gap-2">
          <h2 className="text-lg font-semibold text-shine-charcoal">Next upcoming session</h2>
          <Link
            href={ROUTES.studentSessions}
            className="text-sm font-medium text-shine-royal hover:underline"
          >
            My Sessions →
          </Link>
        </div>
        {nextSession ? (
          <div className="space-y-1 text-sm text-shine-charcoal/80">
            <p className="text-base font-semibold text-shine-charcoal">
              {formatIsoDate(nextSession.date)} ·{" "}
              {formatTimeRange(nextSession.startTime, nextSession.endTime)}
            </p>
            <p>{nextSession.academicYearName}</p>
            <p>Assigned tutor: {nextSession.tutorName}</p>
          </div>
        ) : (
          <p className="text-sm text-shine-charcoal/70">
            No upcoming sessions scheduled yet. Check{" "}
            <Link
              href={ROUTES.studentSessions}
              className="font-medium text-shine-royal hover:underline"
            >
              My Sessions
            </Link>{" "}
            for past sessions.
          </p>
        )}
      </div>

      <div className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-lg font-semibold text-shine-charcoal">Attendance progress</h2>
          <Link
            href={ROUTES.studentAttendance}
            className="text-sm font-medium text-shine-royal hover:underline"
          >
            My Attendance →
          </Link>
        </div>

        {attendanceRecords.length === 0 ? (
          <p className={`${cardClass} text-sm text-shine-charcoal/70`}>
            You are not enrolled in an academic year yet.
          </p>
        ) : (
          attendanceRecords.map((record) => (
            <div key={record.enrolmentId} className={`space-y-4 ${cardClass}`}>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-base font-semibold text-shine-charcoal">
                  {record.academicYearName}
                </h3>
                <span className="rounded-full bg-shine-sky px-2.5 py-1 text-xs font-medium text-shine-royal">
                  {STUDENT_STATUS_LABELS[record.enrolmentStatus]}
                </span>
              </div>
              {record.terms.length === 0 ? (
                <p className="text-sm text-shine-charcoal/70">No terms configured yet.</p>
              ) : (
                <ul className="space-y-4">
                  {record.terms.map((termRecord) => {
                    const { compliance } = termRecord;
                    return (
                      <li key={termRecord.term.id} className="space-y-2">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <p className="text-sm font-medium text-shine-charcoal">
                            {termRecord.term.name}
                          </p>
                          <span
                            className={
                              compliance.meetsRequirement
                                ? "rounded-full bg-emerald-100 px-2.5 py-1 text-xs font-medium text-emerald-800"
                                : "rounded-full bg-amber-100 px-2.5 py-1 text-xs font-medium text-amber-900"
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
                        <p className="text-sm text-shine-charcoal/80">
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
