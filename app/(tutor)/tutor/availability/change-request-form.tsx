"use client";

import { useState, type FormEvent } from "react";
import { requestAvailabilityChangeAction } from "@/app/(tutor)/tutor/availability/actions";
import { FieldError, FormError, FormSuccess } from "@/components/forms/feedback";
import { cardClass, inputClass, labelClass, primaryButtonClass } from "@/components/forms/styles";
import type { ActionFormState } from "@/src/shared/forms/types";
import { formatIsoDate } from "@/src/shared/time/calendar";

export interface ChangeRequestDayOption {
  date: string;
  pendingRequest: { requestedAvailability: boolean } | null;
  assignedSessionCount: number;
}

export function ChangeRequestForm({
  academicYearId,
  month,
  days,
  minimumSessions,
  assignedSessionsInMonth,
}: {
  academicYearId: string;
  month: string;
  days: ChangeRequestDayOption[];
  minimumSessions: number;
  assignedSessionsInMonth: number;
}) {
  const [selectedDate, setSelectedDate] = useState("");
  const [requestedAvailability, setRequestedAvailability] = useState("false");
  const [leadAgreementConfirmed, setLeadAgreementConfirmed] = useState(false);
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const selectable = days.filter((day) => !day.pendingRequest);

  const selectedDay = selectable.find((day) => day.date === selectedDate);
  const remainingAfter = assignedSessionsInMonth - (selectedDay?.assignedSessionCount ?? 0);
  const showCancelWarning =
    requestedAvailability === "false" &&
    Boolean(selectedDay) &&
    minimumSessions > 0 &&
    remainingAfter < minimumSessions;

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError(null);
    setSuccess(null);
    setErrors({});
    try {
      const formData = new FormData(event.currentTarget);
      const result: ActionFormState = await requestAvailabilityChangeAction({}, formData);
      if (result.error) {
        setError(result.error);
        setErrors(result.fieldErrors ?? {});
        return;
      }
      setSuccess(result.successMessage ?? "Change request submitted for admin review.");
      setSelectedDate("");
      setRequestedAvailability("false");
      setLeadAgreementConfirmed(false);
      setReason("");
    } catch {
      setError("Unable to submit the change request right now. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  if (days.length === 0) {
    return null;
  }

  return (
    <form onSubmit={handleSubmit} noValidate className={`space-y-4 ${cardClass}`}>
      <input type="hidden" name="academicYearId" value={academicYearId} />
      <div>
        <h2 className="text-lg font-semibold text-shine-charcoal">
          Request an availability change
        </h2>
        <p className="mt-1 text-sm text-shine-charcoal/70">
          Submitted availability is locked. Request a change for a day and an admin will review it.
        </p>
      </div>

      <FormError message={error ?? undefined} />
      <FormSuccess message={success ?? undefined} />

      {selectable.length === 0 ? (
        <p className="text-sm text-shine-charcoal/70">
          All days in this month already have a pending change request.
        </p>
      ) : (
        <>
          <div className="space-y-1.5">
            <label htmlFor="change-date" className={labelClass}>
              Date
            </label>
            <select
              id="change-date"
              name="date"
              required
              value={selectedDate}
              onChange={(event) => setSelectedDate(event.target.value)}
              className={inputClass}
            >
              <option value="" disabled>
                Select a date
              </option>
              {selectable.map((day) => (
                <option key={day.date} value={day.date}>
                  {formatIsoDate(day.date)}
                </option>
              ))}
            </select>
            <FieldError id="change-date-error" message={errors.date} />
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <label htmlFor="change-requested" className={labelClass}>
                Requested change
              </label>
              <select
                id="change-requested"
                name="requestedAvailability"
                value={requestedAvailability}
                onChange={(event) => {
                  setRequestedAvailability(event.target.value);
                  if (event.target.value === "true") {
                    setLeadAgreementConfirmed(false);
                  }
                }}
                className={inputClass}
              >
                <option value="false">Mark as unavailable</option>
                <option value="true">Mark as available</option>
              </select>
              <p className="text-xs text-shine-charcoal/60">
                Marking a date unavailable is a cancellation request.
              </p>
              <FieldError id="change-requested-error" message={errors.requestedAvailability} />
            </div>
            <div className="space-y-1.5">
              <label htmlFor="change-reason" className={labelClass}>
                Reason
              </label>
              <input
                id="change-reason"
                name="reason"
                type="text"
                required
                maxLength={500}
                value={reason}
                onChange={(event) => setReason(event.target.value)}
                className={inputClass}
              />
              <FieldError id="change-reason-error" message={errors.reason} />
            </div>
          </div>

          {requestedAvailability === "false" ? (
            <div className="space-y-3">
              {showCancelWarning ? (
                <div className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-900">
                  Warning: marking {formatIsoDate(selectedDate)} unavailable would leave you with{" "}
                  {remainingAfter} scheduled session{remainingAfter === 1 ? "" : "s"} in {month}{" "}
                  against the monthly minimum of {minimumSessions}. You can still submit this
                  request — SHINE leads will review it.
                </div>
              ) : null}
              <div className="space-y-1.5">
                <label className="flex items-start gap-2 text-sm text-shine-charcoal">
                  <input
                    type="checkbox"
                    name="leadAgreementConfirmed"
                    checked={leadAgreementConfirmed}
                    onChange={(event) => setLeadAgreementConfirmed(event.target.checked)}
                    aria-describedby={
                      errors.leadAgreementConfirmed ? "lead-agreement-confirmed-error" : undefined
                    }
                    className="mt-0.5 size-4 accent-shine-royal"
                  />
                  <span>
                    I confirm I have spoken with SHINE leads and obtained their agreement to cancel
                    this date.
                  </span>
                </label>
                <FieldError
                  id="lead-agreement-confirmed-error"
                  message={errors.leadAgreementConfirmed}
                />
              </div>
            </div>
          ) : null}

          <button type="submit" disabled={busy} className={primaryButtonClass}>
            {busy ? "Submitting…" : "Submit change request"}
          </button>
        </>
      )}
    </form>
  );
}
