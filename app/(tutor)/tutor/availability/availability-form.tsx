"use client";

import { useActionState, useState } from "react";
import { saveAvailabilityAction } from "@/app/(tutor)/tutor/availability/actions";
import { FieldError, FormError, FormSuccess } from "@/components/forms/feedback";
import { cardClass, primaryButtonClass, secondaryButtonClass } from "@/components/forms/styles";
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
  }[];
  selected: boolean;
}

export function AvailabilityForm({
  academicYearId,
  month,
  days,
  minimumSessions,
}: {
  academicYearId: string;
  month: string;
  days: AvailabilityDayOption[];
  minimumSessions: number;
}) {
  const [state, formAction, isPending] = useActionState<ActionFormState, FormData>(
    saveAvailabilityAction,
    {},
  );
  const [selectedDates, setSelectedDates] = useState<string[]>(() =>
    days.filter((day) => day.selected).map((day) => day.date),
  );
  const errors = state.fieldErrors ?? {};

  function toggleDate(date: string) {
    setSelectedDates((current) =>
      current.includes(date) ? current.filter((value) => value !== date) : [...current, date],
    );
  }

  return (
    <form action={formAction} noValidate className="space-y-4">
      <input type="hidden" name="academicYearId" value={academicYearId} />
      <input type="hidden" name="month" value={month} />

      <div className={`space-y-4 ${cardClass}`}>
        <div>
          <h2 className="text-lg font-semibold text-shine-charcoal">Select your availability</h2>
          <p className="mt-1 text-sm text-shine-charcoal/70">
            Select the days you are available. Being available on a date means you can tutor both
            sessions that day. Selected {selectedDates.length} of {days.length} days · Monthly
            minimum {minimumSessions}
          </p>
        </div>

        <FormError message={state.error} />
        <FormSuccess message={state.successMessage} />
        <FieldError id="availability-dates-error" message={errors.dates} />

        <ul className="space-y-2">
          {days.map((day) => {
            const label = `Available for ${formatIsoDate(day.date)}`;
            return (
              <li key={day.date}>
                <label className="flex cursor-pointer flex-wrap items-center justify-between gap-3 rounded-xl border border-shine-sky bg-shine-mist/40 px-4 py-3">
                  <span>
                    <span className="block text-sm font-medium text-shine-charcoal">
                      {formatIsoDate(day.date)}
                    </span>
                    <span className="block text-xs text-shine-charcoal/60">
                      {day.sessions.length} session{day.sessions.length === 1 ? "" : "s"}:{" "}
                      {day.sessions
                        .map((session) => formatTimeRange(session.startTime, session.endTime))
                        .join(", ")}
                    </span>
                  </span>
                  <span className="flex items-center gap-2 text-sm font-medium text-shine-charcoal">
                    <input
                      type="checkbox"
                      name="dates"
                      value={day.date}
                      checked={selectedDates.includes(day.date)}
                      onChange={() => toggleDate(day.date)}
                      aria-label={label}
                      className="size-4 accent-shine-royal"
                    />
                    Available
                  </span>
                </label>
              </li>
            );
          })}
        </ul>

        <p className="text-xs text-shine-charcoal/60">
          Being available on a day covers all sessions scheduled on that day.
        </p>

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
      </div>
    </form>
  );
}
