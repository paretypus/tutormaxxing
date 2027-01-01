import type { Metadata } from "next";
import { cardClass, inputClass, labelClass, secondaryButtonClass } from "@/components/forms/styles";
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

function remainingDaysLabel(remaining: number): string {
  return remaining === 1 ? "1 more day needed" : `${remaining} more days needed`;
}

function monthDaysHead(month: string): string {
  return `${formatMonthLabel(month).replace(/ \d{4}$/, "")} days`;
}

function dayTimeLabel(day: TutorAvailabilityCalendar["days"][number]): string {
  return `${day.sessions.length} session${day.sessions.length === 1 ? "" : "s"}: ${
    day.sessions
      .map(
        (session) =>
          `${formatTimeRange(session.startTime, session.endTime)} (${session.className})`,
      )
      .join(", ")
  }`;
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
          <h1 className="page-title">Availability</h1>
          <p className={`${cardClass} page-help`}>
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
        <h1 className="page-title">Availability</h1>
        <p className={`${cardClass} page-help`}>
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
          <h1 className="page-title">Availability</h1>
          <p className={`${cardClass} page-help`}>{error.message}</p>
        </section>
      );
    }
    throw error;
  }

  const months =
    calendar.monthsWithSessions.length > 0 ? calendar.monthsWithSessions : [calendar.month];

  return (
    <section className="space-y-4">
      <div>
        <h1 className="page-title">Availability</h1>
        <p className="page-help">
          Mark the days you can tutor in {formatMonthLabel(calendar.month)}. Being available on a day
          covers all sessions that day.
        </p>
      </div>

      <form method="get" className={`grid gap-3 sm:grid-cols-3 ${cardClass}`}>
        <div>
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
        <div>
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
          <button type="submit" className={secondaryButtonClass}>
            View sessions
          </button>
        </div>
      </form>

      {calendar.year.status !== "ACTIVE" ? (
        <p className={`${cardClass} page-help`}>
          {calendar.year.name} is {calendar.year.status.toLowerCase()} and read-only. Availability
          can only be changed for an active academic year.
        </p>
      ) : null}

      {!calendar.canEdit && !calendar.commitment.met ? (
        <div className="feature">
          <p className="board-when">{remainingDaysLabel(calendar.commitment.remaining)}</p>
          <p>
            {calendar.commitment.selectedSessions} of {calendar.minimumSessions} days marked.
          </p>
        </div>
      ) : null}

      {!calendar.canEdit && calendar.commitment.met ? (
        <p className="page-help">Monthly minimum met.</p>
      ) : null}

      {calendar.submission?.status === "SUBMITTED" ? (
        <p className="page-help">{submissionStatusLabel(calendar)}</p>
      ) : (
        <p role="status" className="alert-warning">
          {submissionStatusLabel(calendar)}
        </p>
      )}

      {calendar.days.length === 0 ? (
        <p className={`${cardClass} page-help`}>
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
              className: session.className,
            })),
            selected: day.selected,
          }))}
          minimumSessions={calendar.minimumSessions}
          monthDaysHead={monthDaysHead(calendar.month)}
        />
      ) : (
        <div>
          <h2 className="page-title">
            Your availability for {formatMonthLabel(calendar.month)}
          </h2>
          <p className="page-help">
            Submitted availability is read-only. Use the change request form below to ask for a
            change.
          </p>
          <p className="list-head">{monthDaysHead(calendar.month)}</p>
          <div className="row-list">
            {calendar.days.map((day) => (
              <div key={day.date} className="session-row">
                <div>
                  <strong>{formatIsoDate(day.date)}</strong>
                  <span>{dayTimeLabel(day)}</span>
                  {day.pendingRequest ? (
                    <span>
                      Change requested:{" "}
                      {day.pendingRequest.requestedAvailability ? "available" : "unavailable"}
                    </span>
                  ) : null}
                </div>
                <span className="mark">{day.selected ? "Available" : "Not marked"}</span>
              </div>
            ))}
          </div>
        </div>
      )}

      {calendar.canRequestChange ? (
        <ChangeRequestForm
          key={`change-${calendar.year.id}:${calendar.month}`}
          academicYearId={calendar.year.id}
          month={formatMonthLabel(calendar.month)}
          minimumSessions={calendar.minimumSessions}
          selectedDaysInMonth={calendar.commitment.selectedSessions}
          days={calendar.days.map((day) => ({
            date: day.date,
            selected: day.selected,
            pendingRequest: day.pendingRequest,
          }))}
        />
      ) : null}
    </section>
  );
}
