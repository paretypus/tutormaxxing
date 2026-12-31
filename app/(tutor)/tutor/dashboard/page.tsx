import type { Metadata } from "next";
import Link from "next/link";
import { getTutorAvailabilityCalendar } from "@/src/modules/availability";
import { getTutorUpcomingSessions } from "@/src/modules/attendance";
import { requireRoleForPage } from "@/src/shared/auth/page-guards";
import { isAppError } from "@/src/shared/errors/app-error";
import { ROUTES } from "@/src/shared/navigation/routes";
import { formatIsoDate, formatMonthLabel, formatTimeRange } from "@/src/shared/time/calendar";
import { formatBusinessDate } from "@/src/shared/time/format";

export const metadata: Metadata = {
  title: "Tutor dashboard",
};

export default async function TutorDashboardPage() {
  const actor = await requireRoleForPage("TUTOR");

  let calendar: Awaited<ReturnType<typeof getTutorAvailabilityCalendar>> | null;
  let upcomingSessions: Awaited<ReturnType<typeof getTutorUpcomingSessions>>;
  try {
    calendar = await getTutorAvailabilityCalendar(actor);
  } catch (error) {
    if (!isAppError(error)) {
      throw error;
    }
    calendar = null;
  }
  try {
    upcomingSessions = await getTutorUpcomingSessions(actor);
  } catch (error) {
    if (!isAppError(error)) {
      throw error;
    }
    upcomingSessions = [];
  }

  const nextSession = upcomingSessions[0] ?? null;

  const statusLabel = calendar
    ? !calendar.submission
      ? "Not submitted"
      : calendar.submission.status === "SUBMITTED"
        ? calendar.submission.submittedAt
          ? `Submitted ${formatBusinessDate(calendar.submission.submittedAt)}`
          : "Submitted"
        : "Draft saved"
    : null;

  return (
    <section className="space-y-4">
      <div>
        <h1 className="page-title">Tutor dashboard</h1>
        <p className="page-help">Welcome, {actor.displayName}.</p>
      </div>

      {nextSession ? (
        <div className="feature">
          <div className="flex flex-wrap gap-2">
            <span className="chip chip-yellow">Next session</span>
            <span className="chip">{formatIsoDate(nextSession.date)}</span>
            <span className="chip">
              {formatTimeRange(nextSession.startTime, nextSession.endTime)}
            </span>
          </div>
          <div className="feature-inner">
            <h2 className="page-title">Next upcoming session</h2>
            <p className="page-help">
              {nextSession.students.length === 0
                ? "No students assigned yet."
                : `${nextSession.students.length} ${nextSession.students.length === 1 ? "student is" : "students are"} matched with you.`}
            </p>
            <p className="page-help">{nextSession.academicYearName}</p>
            {nextSession.students.length > 0 ? (
              <p className="page-help">
                {nextSession.students.map((student) => student.name).join(", ")}
              </p>
            ) : null}
            <div className="mt-3.5 flex flex-wrap gap-2">
              <Link href={`/tutor/sessions/${nextSession.sessionId}/log`} className="btn">
                Log session
              </Link>
              <Link href={`/tutor/sessions/${nextSession.sessionId}`} className="btn btn-soft">
                View session
              </Link>
            </div>
          </div>
        </div>
      ) : (
        <div className="card">
          <h2 className="page-title">No upcoming session yet</h2>
          <p className="page-help">
            Your next session will appear here once you are paired with students.
          </p>
          <div className="mt-3.5 flex flex-wrap gap-2">
            <Link href={ROUTES.tutorUpcomingSessions} className="btn btn-soft">
              Upcoming sessions
            </Link>
            <Link href={ROUTES.tutorPastSessions} className="btn btn-soft">
              Past sessions
            </Link>
          </div>
        </div>
      )}

      {upcomingSessions.length > 1 ? (
        <p>
          <Link href={ROUTES.tutorUpcomingSessions} className="font-bold">
            View all upcoming sessions ({upcomingSessions.length})
          </Link>
        </p>
      ) : null}

      {calendar ? (
        <div className="card space-y-3">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div>
              <h2 className="m-0 text-[1.05rem] font-bold tracking-[-0.02em]">
                Availability · {formatMonthLabel(calendar.month)}
              </h2>
              <p className="page-help">
                {calendar.year.name} · {statusLabel}
              </p>
            </div>
            <Link href={ROUTES.tutorAvailability} className="btn btn-soft">
              Manage availability
            </Link>
          </div>
          <p className="page-help">
            Selected {calendar.commitment.selectedSessions} available{" "}
            {calendar.commitment.selectedSessions === 1 ? "day" : "days"} · Monthly minimum{" "}
            {calendar.minimumSessions} sessions
          </p>
          <p
            className={
              calendar.commitment.met ? "font-bold text-[#1d6b3c]" : "font-bold text-[#9b2c2c]"
            }
          >
            {calendar.commitment.met
              ? "Monthly commitment met."
              : `Below monthly minimum (${calendar.commitment.remaining} more needed).`}
          </p>
        </div>
      ) : (
        <p className="card page-help">
          Your tutor profile is not set up or you are not assigned to an active academic year yet.
          Contact a SHINE administrator.
        </p>
      )}
    </section>
  );
}
