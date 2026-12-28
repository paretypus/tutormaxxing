import type { Metadata } from "next";
import Link from "next/link";
import { cardClass, primaryButtonClass, secondaryButtonClass } from "@/components/forms/styles";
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
    <section className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-shine-royal">Tutor dashboard</h1>
        <p className="mt-1 text-sm text-shine-charcoal/70">Welcome, {actor.displayName}.</p>
      </div>

      <div className={`space-y-4 ${cardClass}`}>
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div>
            <h2 className="text-lg font-semibold text-shine-charcoal">Next upcoming session</h2>
            {nextSession ? (
              <p className="mt-1 text-sm text-shine-charcoal/70">
                {formatIsoDate(nextSession.date)} ·{" "}
                {formatTimeRange(nextSession.startTime, nextSession.endTime)} ·{" "}
                {nextSession.academicYearName}
              </p>
            ) : (
              <p className="mt-1 text-sm text-shine-charcoal/70">
                No upcoming sessions assigned yet. Your next session will appear here once paired.
              </p>
            )}
          </div>
        </div>

        {nextSession ? (
          <>
            <p className="text-sm text-shine-charcoal/80">
              Students:{" "}
              {nextSession.students.length === 0
                ? "None assigned"
                : nextSession.students.map((student) => student.name).join(", ")}
            </p>
            <div className="flex flex-wrap gap-2">
              <Link
                href={`/tutor/sessions/${nextSession.sessionId}`}
                className={secondaryButtonClass}
              >
                View session
              </Link>
              <Link
                href={`/tutor/sessions/${nextSession.sessionId}/log`}
                className={primaryButtonClass}
              >
                Log session
              </Link>
              {upcomingSessions.length > 1 ? (
                <Link
                  href={ROUTES.tutorUpcomingSessions}
                  className="px-2 py-2.5 text-sm font-medium text-shine-royal hover:underline"
                >
                  View all upcoming sessions ({upcomingSessions.length})
                </Link>
              ) : null}
            </div>
          </>
        ) : (
          <div className="flex flex-wrap gap-4 text-sm font-medium">
            <Link href={ROUTES.tutorUpcomingSessions} className="text-shine-royal hover:underline">
              Upcoming sessions
            </Link>
            <Link href={ROUTES.tutorPastSessions} className="text-shine-royal hover:underline">
              Past sessions
            </Link>
          </div>
        )}
      </div>

      {calendar ? (
        <div className={`space-y-3 ${cardClass}`}>
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div>
              <h2 className="text-base font-semibold text-shine-charcoal">
                Availability · {formatMonthLabel(calendar.month)}
              </h2>
              <p className="mt-1 text-sm text-shine-charcoal/70">
                {calendar.year.name} · {statusLabel}
              </p>
            </div>
            <Link href={ROUTES.tutorAvailability} className={secondaryButtonClass}>
              Manage availability
            </Link>
          </div>
          <p className="text-sm text-shine-charcoal/70">
            Selected {calendar.commitment.selectedSessions} available{" "}
            {calendar.commitment.selectedSessions === 1 ? "day" : "days"} · Monthly minimum{" "}
            {calendar.minimumSessions} sessions
          </p>
          <p
            className={
              calendar.commitment.met
                ? "text-sm font-medium text-emerald-800"
                : "text-sm font-medium text-amber-900"
            }
          >
            {calendar.commitment.met
              ? "Monthly commitment met."
              : `Below monthly minimum (${calendar.commitment.remaining} more needed).`}
          </p>
        </div>
      ) : (
        <p className={`${cardClass} text-sm text-shine-charcoal/70`}>
          Your tutor profile is not set up or you are not assigned to an active academic year yet.
          Contact a SHINE administrator.
        </p>
      )}
    </section>
  );
}
