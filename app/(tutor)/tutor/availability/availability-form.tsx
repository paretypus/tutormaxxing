"use client";

import { useActionState, useState } from "react";
import { saveAvailabilityAction } from "@/app/(tutor)/tutor/availability/actions";
import { FieldError, FormError, FormSuccess } from "@/components/forms/feedback";
import { primaryButtonClass, secondaryButtonClass } from "@/components/forms/styles";
import type { ActionFormState } from "@/src/shared/forms/types";
import { formatIsoDate, formatTimeRange } from "@/src/shared/time/calendar";

export interface AvailabilityDayOption {
  date: string;
  sessions: {
    id: string;
    startTime: string;
    endTime: string;
    capacity: number;
    termName: string | null;
    className: string;
  }[];
  selected: boolean;
}

function remainingDaysLabel(remaining: number): string {
  return remaining === 1 ? "1 more day needed" : `${remaining} more days needed`;
}

export function AvailabilityForm({
  academicYearId,
  month,
  days,
  minimumSessions,
  monthDaysHead,
}: {
  academicYearId: string;
  month: string;
  days: AvailabilityDayOption[];
  minimumSessions: number;
  monthDaysHead: string;
}) {
  const [state, formAction, isPending] = useActionState<ActionFormState, FormData>(
    saveAvailabilityAction,
    {},
  );
  const [selectedDates, setSelectedDates] = useState<string[]>(() =>
    days.filter((day) => day.selected).map((day) => day.date),
  );
  const errors = state.fieldErrors ?? {};
  const remaining = Math.max(minimumSessions - selectedDates.length, 0);

  function toggleDate(date: string) {
    setSelectedDates((current) =>
      current.includes(date) ? current.filter((value) => value !== date) : [...current, date],
    );
  }

  return (
    <form action={formAction} noValidate className="space-y-4">
      <input type="hidden" name="academicYearId" value={academicYearId} />
      <input type="hidden" name="month" value={month} />

      {remaining > 0 ? (
        <div className="feature">
          <p className="board-when">{remainingDaysLabel(remaining)}</p>
          <p>
            {selectedDates.length} of {minimumSessions} days marked.
          </p>
        </div>
      ) : (
        <p className="page-help">Monthly minimum met.</p>
      )}

      <FormError message={state.error} />
      <FormSuccess message={state.successMessage} />
      <FieldError id="availability-dates-error" message={errors.dates} />

      <p className="list-head">{monthDaysHead}</p>
      <div className="row-list">
        {days.map((day) => {
          const selected = selectedDates.includes(day.date);
          const label = `Available for ${formatIsoDate(day.date)}`;
          return (
            <label key={day.date} className="session-row cursor-pointer">
              <div>
                <strong>{formatIsoDate(day.date)}</strong>
                <span>
                  {day.sessions.length} session{day.sessions.length === 1 ? "" : "s"}:{" "}
                  {day.sessions
                    .map(
                      (session) =>
                        `${formatTimeRange(session.startTime, session.endTime)} (${session.className})`,
                    )
                    .join(", ")}
                </span>
              </div>
              <span className="flex items-center gap-2">
                <input
                  type="checkbox"
                  name="dates"
                  value={day.date}
                  checked={selected}
                  onChange={() => toggleDate(day.date)}
                  aria-label={label}
                />
                <span className="mark">{selected ? "Available" : "Not marked"}</span>
              </span>
            </label>
          );
        })}
      </div>

      <div className="flex flex-wrap gap-2">
        <button
          type="submit"
          name="intent"
          value="draft"
          disabled={isPending}
          className={secondaryButtonClass}
        >
          {isPending ? "Saving…" : "Save draft"}
        </button>
        <button
          type="submit"
          name="intent"
          value="submit"
          disabled={isPending}
          className={primaryButtonClass}
        >
          {isPending ? "Submitting…" : "Submit availability"}
        </button>
      </div>
    </form>
  );
}
