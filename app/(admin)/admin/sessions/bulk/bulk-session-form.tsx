"use client";

import { useActionState, useMemo, useState } from "react";
import { createSessionsBulkAction } from "@/app/(admin)/admin/sessions/actions";
import { FieldError, FormError } from "@/components/forms/feedback";
import { useFormResetKey } from "@/components/forms/form-reset";
import {
  cardClass,
  inputClass,
  labelClass,
  primaryButtonClass,
  secondaryButtonClass,
} from "@/components/forms/styles";
import {
  SESSION_STATUSES,
  SESSION_STATUS_LABELS,
  WEEKDAY_LABELS,
  type SessionStatus,
} from "@/src/modules/sessions/domain/status";
import type { ActionFormState } from "@/src/shared/forms/types";
import {
  enumerateIsoDates,
  formatIsoDate,
  isValidIsoDate,
  weekdayIndexForIsoDate,
} from "@/src/shared/time/calendar";

export interface BulkSessionYearOption {
  id: string;
  name: string;
  startDate: string;
  endDate: string;
  defaultCapacity: number;
  terms: { id: string; name: string }[];
  classes: { id: string; name: string }[];
}

interface TimeSlotInput {
  startTime: string;
  endTime: string;
}

export function BulkSessionForm({
  years,
  defaultYearId,
}: {
  years: BulkSessionYearOption[];
  defaultYearId?: string;
}) {
  const [state, formAction, isPending] = useActionState<ActionFormState, FormData>(
    createSessionsBulkAction,
    {},
  );
  const formResetKey = useFormResetKey(state);
  const initialYear = years.find((year) => year.id === defaultYearId) ?? years[0];
  const [selectedYearId, setSelectedYearId] = useState(initialYear?.id ?? "");
  const [classId, setClassId] = useState(initialYear?.classes[0]?.id ?? "");
  const [termId, setTermId] = useState("");
  const [startDate, setStartDate] = useState(initialYear?.startDate ?? "");
  const [endDate, setEndDate] = useState(initialYear?.endDate ?? "");
  const [weekdays, setWeekdays] = useState<number[]>([]);
  const [slots, setSlots] = useState<TimeSlotInput[]>([{ startTime: "", endTime: "" }]);
  const [capacity, setCapacity] = useState("");
  const [status, setStatus] = useState<SessionStatus>("PLANNED");
  const selectedYear = years.find((year) => year.id === selectedYearId) ?? initialYear;
  const errors = state.fieldErrors ?? {};

  function handleYearChange(yearId: string) {
    setSelectedYearId(yearId);
    setTermId("");
    const year = years.find((candidate) => candidate.id === yearId);
    if (year) {
      setStartDate(year.startDate);
      setEndDate(year.endDate);
      setClassId(year.classes[0]?.id ?? "");
    }
  }

  function toggleWeekday(day: number) {
    setWeekdays((current) =>
      current.includes(day) ? current.filter((value) => value !== day) : [...current, day],
    );
  }

  function updateSlot(index: number, patch: Partial<TimeSlotInput>) {
    setSlots((current) =>
      current.map((slot, slotIndex) => (slotIndex === index ? { ...slot, ...patch } : slot)),
    );
  }

  function addSlot() {
    setSlots((current) =>
      current.length >= 5 ? current : [...current, { startTime: "", endTime: "" }],
    );
  }

  function removeSlot(index: number) {
    setSlots((current) =>
      current.length <= 1 ? current : current.filter((_, slotIndex) => slotIndex !== index),
    );
  }

  const previewDates = useMemo(() => {
    if (!isValidIsoDate(startDate) || !isValidIsoDate(endDate) || endDate < startDate) {
      return [];
    }
    if (weekdays.length === 0) {
      return [];
    }
    return enumerateIsoDates(startDate, endDate).filter((date) =>
      weekdays.includes(weekdayIndexForIsoDate(date)),
    );
  }, [startDate, endDate, weekdays]);

  const previewCount = previewDates.length * slots.length;
  const outsideYear = selectedYear
    ? previewDates.some((date) => date < selectedYear.startDate || date > selectedYear.endDate)
    : false;
  const slotsIncomplete = slots.some((slot) => !slot.startTime || !slot.endTime);

  return (
    <form action={formAction} noValidate className="space-y-4">
      <FormError message={state.error} />

      <div className={`space-y-4 ${cardClass}`}>
        <h2 className="text-lg font-semibold text-shine-charcoal">Session pattern</h2>

        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-1.5">
            <label htmlFor="bulk-year" className={labelClass}>
              Academic year
            </label>
            <select
              key={`year-${formResetKey}`}
              id="bulk-year"
              name="academicYearId"
              value={selectedYearId}
              onChange={(event) => handleYearChange(event.target.value)}
              className={inputClass}
            >
              {years.map((year) => (
                <option key={year.id} value={year.id}>
                  {year.name}
                </option>
              ))}
            </select>
            <FieldError id="bulk-year-error" message={errors.academicYearId} />
          </div>

          <div className="space-y-1.5">
            <label htmlFor="bulk-term" className={labelClass}>
              Term (optional)
            </label>
            <select
              key={`${selectedYearId}-${formResetKey}`}
              id="bulk-term"
              name="termId"
              value={termId}
              onChange={(event) => setTermId(event.target.value)}
              className={inputClass}
            >
              <option value="">No term</option>
              {(selectedYear?.terms ?? []).map((term) => (
                <option key={term.id} value={term.id}>
                  {term.name}
                </option>
              ))}
            </select>
            <FieldError id="bulk-term-error" message={errors.termId} />
          </div>
        </div>

        <div className="space-y-1.5 sm:max-w-sm">
          <label htmlFor="bulk-class" className={labelClass}>
            Class
          </label>
          <select
            key={`class-${selectedYearId}-${formResetKey}`}
            id="bulk-class"
            name="classId"
            required
            value={classId}
            onChange={(event) => setClassId(event.target.value)}
            className={inputClass}
          >
            <option value="" disabled>
              Select a class
            </option>
            {(selectedYear?.classes ?? []).map((academicClass) => (
              <option key={academicClass.id} value={academicClass.id}>
                {academicClass.name}
              </option>
            ))}
          </select>
          <FieldError id="bulk-class-error" message={errors.classId} />
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-1.5">
            <label htmlFor="bulk-start-date" className={labelClass}>
              Start date
            </label>
            <input
              id="bulk-start-date"
              name="startDate"
              type="date"
              required
              value={startDate}
              onChange={(event) => setStartDate(event.target.value)}
              className={inputClass}
            />
            <FieldError id="bulk-start-date-error" message={errors.startDate} />
          </div>
          <div className="space-y-1.5">
            <label htmlFor="bulk-end-date" className={labelClass}>
              End date
            </label>
            <input
              id="bulk-end-date"
              name="endDate"
              type="date"
              required
              value={endDate}
              onChange={(event) => setEndDate(event.target.value)}
              className={inputClass}
            />
            <FieldError id="bulk-end-date-error" message={errors.endDate} />
          </div>
        </div>

        <fieldset
          className="space-y-2"
          aria-describedby={errors.weekdays ? "bulk-weekdays-error" : undefined}
        >
          <legend className={labelClass}>Days of the week</legend>
          <div className="flex flex-wrap gap-3">
            {WEEKDAY_LABELS.map((label, index) => (
              <label key={label} className="flex items-center gap-1.5 text-sm text-shine-charcoal">
                <input
                  key={`${index}-${formResetKey}`}
                  type="checkbox"
                  name="weekdays"
                  value={index}
                  checked={weekdays.includes(index)}
                  onChange={() => toggleWeekday(index)}
                  className="size-4 accent-shine-royal"
                />
                {label}
              </label>
            ))}
          </div>
          <FieldError id="bulk-weekdays-error" message={errors.weekdays} />
        </fieldset>

        <fieldset
          className="space-y-3"
          aria-describedby={errors.timeSlots ? "bulk-slots-error" : undefined}
        >
          <legend className={labelClass}>Time slots</legend>
          {slots.map((slot, index) => (
            <div key={index} className="flex flex-wrap items-end gap-3">
              <div className="space-y-1.5">
                <label htmlFor={`bulk-slot-${index}-start`} className={labelClass}>
                  Slot {index + 1} start time
                </label>
                <input
                  id={`bulk-slot-${index}-start`}
                  name="slotStart"
                  type="time"
                  required
                  value={slot.startTime}
                  onChange={(event) => updateSlot(index, { startTime: event.target.value })}
                  className={inputClass}
                />
                <FieldError
                  id={`bulk-slot-${index}-start-error`}
                  message={errors[`timeSlots.${index}.startTime`]}
                />
              </div>
              <div className="space-y-1.5">
                <label htmlFor={`bulk-slot-${index}-end`} className={labelClass}>
                  Slot {index + 1} end time
                </label>
                <input
                  id={`bulk-slot-${index}-end`}
                  name="slotEnd"
                  type="time"
                  required
                  value={slot.endTime}
                  onChange={(event) => updateSlot(index, { endTime: event.target.value })}
                  className={inputClass}
                />
                <FieldError
                  id={`bulk-slot-${index}-end-error`}
                  message={errors[`timeSlots.${index}.endTime`]}
                />
              </div>
              {slots.length > 1 ? (
                <button
                  type="button"
                  onClick={() => removeSlot(index)}
                  className={secondaryButtonClass}
                >
                  Remove slot {index + 1}
                </button>
              ) : null}
            </div>
          ))}
          <FieldError id="bulk-slots-error" message={errors.timeSlots} />
          <button
            type="button"
            onClick={addSlot}
            disabled={slots.length >= 5}
            className={secondaryButtonClass}
          >
            Add time slot
          </button>
        </fieldset>

        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-1.5">
            <label htmlFor="bulk-capacity" className={labelClass}>
              Capacity
            </label>
            <input
              id="bulk-capacity"
              name="capacity"
              type="number"
              min={1}
              max={100}
              placeholder={`Default: ${selectedYear?.defaultCapacity ?? 7}`}
              value={capacity}
              onChange={(event) => setCapacity(event.target.value)}
              className={inputClass}
            />
            <p className="text-xs text-shine-charcoal/60">Leave blank to use the year default.</p>
            <FieldError id="bulk-capacity-error" message={errors.capacity} />
          </div>
          <div className="space-y-1.5">
            <label htmlFor="bulk-status" className={labelClass}>
              Status
            </label>
            <select
              key={`status-${formResetKey}`}
              id="bulk-status"
              name="status"
              value={status}
              onChange={(event) => setStatus(event.target.value as SessionStatus)}
              className={inputClass}
            >
              {SESSION_STATUSES.map((code) => (
                <option key={code} value={code}>
                  {SESSION_STATUS_LABELS[code]}
                </option>
              ))}
            </select>
            <FieldError id="bulk-status-error" message={errors.status} />
          </div>
        </div>

        <div className="inset space-y-2">
          <h3 className="text-sm font-semibold text-shine-charcoal">Preview</h3>
          {!isValidIsoDate(startDate) || !isValidIsoDate(endDate) || endDate < startDate ? (
            <p className="page-help">Enter a valid date range.</p>
          ) : weekdays.length === 0 ? (
            <p className="page-help">Select at least one weekday to preview sessions.</p>
          ) : (
            <>
              <p className="page-help">
                Preview: {previewCount} session{previewCount === 1 ? "" : "s"} across{" "}
                {previewDates.length} day{previewDates.length === 1 ? "" : "s"}
              </p>
              {slotsIncomplete ? (
                <p className="text-xs text-amber-900">
                  Fill in start and end times for every slot.
                </p>
              ) : null}
              {outsideYear ? (
                <p className="text-xs text-amber-900">
                  Some generated dates fall outside the academic year.
                </p>
              ) : null}
              {previewDates.length > 0 ? (
                <ul className="flex flex-wrap gap-1.5">
                  {previewDates.slice(0, 12).map((date) => (
                    <li
                      key={date}
                      className="rounded-full bg-white px-2.5 py-1 text-xs font-medium text-shine-charcoal"
                    >
                      {formatIsoDate(date)}
                    </li>
                  ))}
                  {previewDates.length > 12 ? (
                    <li className="px-2 py-1 text-xs text-shine-charcoal/60">
                      +{previewDates.length - 12} more dates
                    </li>
                  ) : null}
                </ul>
              ) : null}
            </>
          )}
        </div>

        <button type="submit" disabled={isPending} className={primaryButtonClass}>
          {isPending ? "Creating sessions…" : "Create sessions"}
        </button>
      </div>
    </form>
  );
}
