"use client";

import { useActionState, useState } from "react";
import { createSessionAction } from "@/app/(admin)/admin/sessions/actions";
import { FieldError, FormError } from "@/components/forms/feedback";
import { useFormResetKey } from "@/components/forms/form-reset";
import { cardClass, inputClass, labelClass, primaryButtonClass } from "@/components/forms/styles";
import {
  SESSION_STATUSES,
  SESSION_STATUS_LABELS,
  type SessionStatus,
} from "@/src/modules/sessions/domain/status";
import type { ActionFormState } from "@/src/shared/forms/types";

export interface SessionYearOption {
  id: string;
  name: string;
  defaultCapacity: number;
  terms: { id: string; name: string }[];
  classes: { id: string; name: string }[];
}

export function CreateSessionForm({
  years,
  defaultYearId,
}: {
  years: SessionYearOption[];
  defaultYearId?: string;
}) {
  const [state, formAction, isPending] = useActionState<ActionFormState, FormData>(
    createSessionAction,
    {},
  );
  const formResetKey = useFormResetKey(state);
  const [selectedYearId, setSelectedYearId] = useState(defaultYearId ?? years[0]?.id ?? "");
  const initialYear = years.find((year) => year.id === (defaultYearId ?? years[0]?.id)) ?? years[0];
  const [classId, setClassId] = useState(initialYear?.classes[0]?.id ?? "");
  const [termId, setTermId] = useState("");
  const [date, setDate] = useState("");
  const [startTime, setStartTime] = useState("19:00");
  const [endTime, setEndTime] = useState("21:00");
  const [capacity, setCapacity] = useState("");
  const [status, setStatus] = useState<SessionStatus>("PLANNED");
  const selectedYear = years.find((year) => year.id === selectedYearId) ?? years[0];
  const errors = state.fieldErrors ?? {};

  return (
    <form action={formAction} noValidate className={`space-y-4 ${cardClass}`}>
      <input type="hidden" name="academicYearId" value={selectedYearId} />

      <FormError message={state.error} />

      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-1.5">
          <label htmlFor="session-year" className={labelClass}>
            Academic year
          </label>
          <select
            key={`year-${formResetKey}`}
            id="session-year"
            name="academicYearId"
            value={selectedYearId}
            onChange={(event) => {
              const nextYearId = event.target.value;
              setSelectedYearId(nextYearId);
              setTermId("");
              const nextYear = years.find((year) => year.id === nextYearId);
              setClassId(nextYear?.classes[0]?.id ?? "");
            }}
            className={inputClass}
          >
            {years.map((year) => (
              <option key={year.id} value={year.id}>
                {year.name}
              </option>
            ))}
          </select>
          <FieldError id="session-year-error" message={errors.academicYearId} />
        </div>

        <div className="space-y-1.5">
          <label htmlFor="session-term" className={labelClass}>
            Term (optional)
          </label>
          <select
            key={`${selectedYearId}-${formResetKey}`}
            id="session-term"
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
          <FieldError id="session-term-error" message={errors.termId} />
        </div>
      </div>

      <div className="space-y-1.5 sm:max-w-sm">
        <label htmlFor="session-class" className={labelClass}>
          Class
        </label>
        <select
          key={`class-${selectedYearId}-${formResetKey}`}
          id="session-class"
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
        <FieldError id="session-class-error" message={errors.classId} />
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="space-y-1.5">
          <label htmlFor="session-date" className={labelClass}>
            Date
          </label>
          <input
            id="session-date"
            name="date"
            type="date"
            required
            value={date}
            onChange={(event) => setDate(event.target.value)}
            aria-invalid={Boolean(errors.date)}
            aria-describedby={errors.date ? "session-date-error" : undefined}
            className={inputClass}
          />
          <FieldError id="session-date-error" message={errors.date} />
        </div>
        <div className="space-y-1.5">
          <label htmlFor="session-start" className={labelClass}>
            Start time
          </label>
          <input
            id="session-start"
            name="startTime"
            type="time"
            required
            value={startTime}
            onChange={(event) => setStartTime(event.target.value)}
            aria-invalid={Boolean(errors.startTime)}
            aria-describedby={errors.startTime ? "session-start-error" : undefined}
            className={inputClass}
          />
          <FieldError id="session-start-error" message={errors.startTime} />
        </div>
        <div className="space-y-1.5">
          <label htmlFor="session-end" className={labelClass}>
            End time
          </label>
          <input
            id="session-end"
            name="endTime"
            type="time"
            required
            value={endTime}
            onChange={(event) => setEndTime(event.target.value)}
            aria-invalid={Boolean(errors.endTime)}
            aria-describedby={errors.endTime ? "session-end-error" : undefined}
            className={inputClass}
          />
          <FieldError id="session-end-error" message={errors.endTime} />
        </div>
        <div className="space-y-1.5">
          <label htmlFor="session-capacity" className={labelClass}>
            Capacity
          </label>
          <input
            id="session-capacity"
            name="capacity"
            type="number"
            min={1}
            max={100}
            placeholder={`Default: ${selectedYear?.defaultCapacity ?? 7}`}
            value={capacity}
            onChange={(event) => setCapacity(event.target.value)}
            aria-describedby="session-capacity-hint"
            className={inputClass}
          />
          <p id="session-capacity-hint" className="text-xs text-shine-charcoal/60">
            Leave blank to use the year default.
          </p>
          <FieldError id="session-capacity-error" message={errors.capacity} />
        </div>
      </div>

      <div className="space-y-1.5 sm:max-w-xs">
        <label htmlFor="session-status" className={labelClass}>
          Status
        </label>
        <select
          key={`status-${formResetKey}`}
          id="session-status"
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
        <FieldError id="session-status-error" message={errors.status} />
      </div>

      <button type="submit" disabled={isPending} className={primaryButtonClass}>
        {isPending ? "Creating session…" : "Create session"}
      </button>
    </form>
  );
}
