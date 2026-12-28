import type { Metadata } from "next";
import { cardClass, inputClass, labelClass, primaryButtonClass } from "@/components/forms/styles";
import {
  getTutorAvailabilityCalendar,
  listTutorAvailabilityYears,
  type TutorAvailabilityCalendar,
} from "@/src/modules/availability";
import { requireRoleForPage } from "@/src/shared/auth/page-guards";
import { isAppError } from "@/src/shared/errors/app-error";
import { formatIsoDate, formatMonthLabel, formatTimeRange } from "@/src/shared/time/calendar";
import { formatBusinessDate } from "@/src/shared/time/format";
import { AvailabilityForm } from "./availability-form";
import { ChangeRequestForm } from "./change-request-form";

export const metadata: Metadata = {
  title: "Availability",
};

function submissionStatusLabel(calendar: TutorAvailabilityCalendar): string {
  if (!calendar.submission) {
    return "Not submitted";
  }
  if (calendar.submission.status === "SUBMITTED") {
    return calendar.submission.submittedAt
      ? `Submitted ${formatBusinessDate(calendar.submission.submittedAt)}`
      : "Submitted";
  }
  return "Draft saved (not submitted)";
}

export default async function TutorAvailabilityPage({
  searchParams,
}: {
  searchParams: Promise<{ yearId?: string | string[]; month?: string | string[] }>;
}) {
  const params = await searchParams;
  const actor = await requireRoleForPage("TUTOR");
  const yearId = Array.isArray(params.yearId) ? params.yearId[0] : params.yearId;
  const monthParam = Array.isArray(params.month) ? params.month[0] : params.month;

  let years;
  try {
    years = await listTutorAvailabilityYears(actor);
  } catch (error) {
    if (isAppError(error)) {
      return (
        <section className="space-y-4">
          <h1 className="text-2xl font-bold tracking-tight text-shine-royal">Availability</h1>
          <p className={`${cardClass} text-sm text-shine-charcoal/70`}>
            Your tutor profile is not set up yet. Contact a SHINE administrator.
          </p>
        </section>
      );
    }
    throw error;
  }

  if (years.length === 0) {
    return (
      <section className="space-y-4">
        <h1 className="text-2xl font-bold tracking-tight text-shine-royal">Availability</h1>
        <p className={`${cardClass} text-sm text-shine-charcoal/70`}>
          You are not assigned to an active academic year yet. Contact a SHINE administrator.
        </p>
      </section>
    );
  }

  let calendar: TutorAvailabilityCalendar;
  try {
    calendar = await getTutorAvailabilityCalendar(actor, {
      academicYearId: yearId,
      month: monthParam,
    });
  } catch (error) {
    if (isAppError(error)) {
      return (
        <section className="space-y-4">
          <h1 className="text-2xl font-bold tracking-tight text-shine-royal">Availability</h1>
          <p className={`${cardClass} text-sm text-shine-charcoal/70`}>{error.message}</p>
        </section>
      );
    }
    throw error;
  }

  const months =
    calendar.monthsWithSessions.length > 0 ? calendar.monthsWithSessions : [calendar.month];

  return (
    <section className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-shine-royal">Availability</h1>
        <p className="mt-1 text-sm text-shine-charcoal/70">
          Select the days you can tutor and submit your availability for the month. Being available
          on a day covers all sessions scheduled on that day.
        </p>
      </div>

      <form method="get" className={`grid gap-3 sm:grid-cols-3 ${cardClass}`}>
        <div className="space-y-1.5">
          <label htmlFor="availability-year" className={labelClass}>
            Academic year
          </label>
          <select
            id="availability-year"
            name="yearId"
            defaultValue={calendar.year.id}
            className={inputClass}
          >
            {years.map((year) => (
              <option key={year.id} value={year.id}>
                {year.name}
              </option>
            ))}
          </select>
        </div>
        <div className="space-y-1.5">
          <label htmlFor="availability-month" className={labelClass}>
            Month
          </label>
          <select
            id="availability-month"
            name="month"
            defaultValue={calendar.month}
            className={inputClass}
          >
            {months.map((month) => (
              <option key={month} value={month}>
                {formatMonthLabel(month)}
              </option>
            ))}
          </select>
        </div>
        <div className="flex items-end">
          <button type="submit" className={primaryButtonClass}>
            View sessions
          </button>
        </div>
      </form>

      {calendar.year.status !== "ACTIVE" ? (
        <p className={`${cardClass} text-sm text-shine-charcoal/70`}>
          {calendar.year.name} is {calendar.year.status.toLowerCase()} and read-only. Availability
          can only be changed for an active academic year.
        </p>
      ) : null}

      <div className={`space-y-2 ${cardClass}`}>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-lg font-semibold text-shine-charcoal">
            {formatMonthLabel(calendar.month)} status
          </h2>
          <span className="rounded-full bg-shine-sky px-2.5 py-1 text-xs font-medium text-shine-royal">
            {submissionStatusLabel(calendar)}
          </span>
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
            ? "Monthly minimum met."
            : `Below monthly minimum (${calendar.commitment.remaining} more needed).`}
        </p>
      </div>

      {calendar.days.length === 0 ? (
        <p className={`${cardClass} text-sm text-shine-charcoal/70`}>
          No sessions are configured for {formatMonthLabel(calendar.month)} in {calendar.year.name}.
        </p>
      ) : calendar.canEdit ? (
        <AvailabilityForm
          key={`${calendar.year.id}:${calendar.month}`}
          academicYearId={calendar.year.id}
          month={calendar.month}
          days={calendar.days.map((day) => ({
            date: day.date,
            sessions: day.sessions.map((session) => ({
              id: session.id,
              startTime: session.startTime,
              endTime: session.endTime,
              capacity: session.capacity,
              termName: session.termName,
            })),
            selected: day.selected,
          }))}
          minimumSessions={calendar.minimumSessions}
        />
      ) : (
        <div className={`space-y-3 ${cardClass}`}>
          <div>
            <h2 className="text-lg font-semibold text-shine-charcoal">
              Your availability for {formatMonthLabel(calendar.month)}
            </h2>
            <p className="mt-1 text-sm text-shine-charcoal/70">
              Submitted availability is read-only. Use the change request form below to ask for a
              change.
            </p>
          </div>
          <ul className="divide-y divide-shine-sky">
            {calendar.days.map((day) => (
              <li key={day.date} className="flex flex-wrap items-center justify-between gap-2 py-3">
                <div>
                  <p className="text-sm font-medium text-shine-charcoal">
                    {formatIsoDate(day.date)}
                  </p>
                  <p className="text-xs text-shine-charcoal/60">
                    {day.sessions.length} session{day.sessions.length === 1 ? "" : "s"}:{" "}
                    {day.sessions
                      .map((session) => formatTimeRange(session.startTime, session.endTime))
                      .join(", ")}
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <span
                    className={
                      day.selected
                        ? "rounded-full bg-emerald-100 px-2.5 py-1 text-xs font-medium text-emerald-800"
                        : "rounded-full bg-shine-charcoal/10 px-2.5 py-1 text-xs font-medium text-shine-charcoal/70"
                    }
                  >
                    {day.selected ? "Available" : "Not available"}
                  </span>
                  {day.pendingRequest ? (
                    <span className="rounded-full bg-amber-100 px-2.5 py-1 text-xs font-medium text-amber-900">
                      Change requested:{" "}
                      {day.pendingRequest.requestedAvailability ? "available" : "unavailable"}
                    </span>
                  ) : null}
                </div>
              </li>
            ))}
          </ul>
        </div>
      )}

      {calendar.canRequestChange ? (
        <ChangeRequestForm
          key={`change-${calendar.year.id}:${calendar.month}`}
          academicYearId={calendar.year.id}
          month={formatMonthLabel(calendar.month)}
          minimumSessions={calendar.minimumSessions}
          assignedSessionsInMonth={calendar.assignedSessionsInMonth}
          days={calendar.days.map((day) => ({
            date: day.date,
            pendingRequest: day.pendingRequest,
            assignedSessionCount: day.assignedSessionCount,
          }))}
        />
      ) : null}
    </section>
  );
}
