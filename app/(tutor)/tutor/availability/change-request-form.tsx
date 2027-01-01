"use client";

import { useMemo, useState, type FormEvent } from "react";
import { requestAvailabilityChangeAction } from "@/app/(tutor)/tutor/availability/actions";
import { FieldError, FormError, FormSuccess, FormWarning } from "@/components/forms/feedback";
import { cardClass, inputClass, labelClass, primaryButtonClass } from "@/components/forms/styles";
import type { ActionFormState } from "@/src/shared/forms/types";
import { formatIsoDate } from "@/src/shared/time/calendar";

export interface ChangeRequestDayOption {
  date: string;
  selected: boolean;
  pendingRequest: { requestedAvailability: boolean } | null;
}

export function ChangeRequestForm({
  academicYearId,
  month,
  days,
  minimumSessions,
  selectedDaysInMonth,
}: {
  academicYearId: string;
  month: string;
  days: ChangeRequestDayOption[];
  minimumSessions: number;
  selectedDaysInMonth: number;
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
  const remainingAvailableDays = selectedDay?.selected
    ? selectedDaysInMonth - 1
    : selectedDaysInMonth;
  const showCancelWarning =
    requestedAvailability === "false" &&
    Boolean(selectedDay?.selected) &&
    minimumSessions > 0 &&
    remainingAvailableDays < minimumSessions;

  const changeOptions = useMemo(() => {
    if (!selectedDay) {
      return [
        { value: "false", label: "Mark as unavailable" },
        { value: "true", label: "Mark as available" },
      ];
    }
    return selectedDay.selected
      ? [{ value: "false", label: "Mark as unavailable" }]
      : [{ value: "true", label: "Mark as available" }];
  }, [selectedDay]);

  function handleDateChange(date: string) {
    setSelectedDate(date);
    const day = selectable.find((item) => item.date === date);
    const nextAvailability = day?.selected ? "false" : "true";
    setRequestedAvailability(nextAvailability);
    if (nextAvailability === "true") {
      setLeadAgreementConfirmed(false);
    }
  }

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
        <h2 className="page-title">Request an availability change</h2>
        <p className="page-help">
          Submitted availability is locked. Request a change for a day and an admin will review it.
        </p>
      </div>

      <FormError message={error ?? undefined} />
      <FormSuccess message={success ?? undefined} />

      {selectable.length === 0 ? (
        <p className="page-help">All days in this month already have a pending change request.</p>
      ) : (
        <>
          <div>
            <label htmlFor="change-date" className={labelClass}>
              Date
            </label>
            <select
              id="change-date"
              name="date"
              required
              value={selectedDate}
              onChange={(event) => handleDateChange(event.target.value)}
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

          <div>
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
              {changeOptions.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
            <p className="page-help">Marking a date unavailable is a cancellation request.</p>
            <FieldError id="change-requested-error" message={errors.requestedAvailability} />
          </div>

          <div>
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

          {requestedAvailability === "false" ? (
            <div className="space-y-3">
              {showCancelWarning ? (
                <FormWarning>
                  Warning: marking {formatIsoDate(selectedDate)} unavailable would leave you with{" "}
                  {remainingAvailableDays} available day{remainingAvailableDays === 1 ? "" : "s"} in{" "}
                  {month} against the monthly minimum of {minimumSessions}. You can still submit this
                  request. SHINE leads will review it.
                </FormWarning>
              ) : null}
              <div>
                <label className="check">
                  <input
                    type="checkbox"
                    name="leadAgreementConfirmed"
                    checked={leadAgreementConfirmed}
                    onChange={(event) => setLeadAgreementConfirmed(event.target.checked)}
                    aria-describedby={
                      errors.leadAgreementConfirmed ? "lead-agreement-confirmed-error" : undefined
                    }
                  />
                  I confirm I have spoken with SHINE leads and obtained their agreement to cancel
                  this date.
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
