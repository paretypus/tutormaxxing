"use client";

import { useActionState } from "react";
import { updateSessionAction } from "@/app/(admin)/admin/sessions/actions";
import { FieldError, FormError, FormSuccess } from "@/components/forms/feedback";
import { cardClass, inputClass, labelClass, primaryButtonClass } from "@/components/forms/styles";
import {
  SESSION_STATUSES,
  SESSION_STATUS_LABELS,
  type SessionStatus,
} from "@/src/modules/sessions/domain/status";
import type { ActionFormState } from "@/src/shared/forms/types";

export function UpdateSessionForm({
  session,
  terms,
}: {
  session: {
    id: string;
    termId: string | null;
    date: string;
    startTime: string;
    endTime: string;
    capacity: number;
    status: SessionStatus;
  };
  terms: { id: string; name: string }[];
}) {
  const [state, formAction, isPending] = useActionState<ActionFormState, FormData>(
    updateSessionAction,
    {},
  );
  const errors = state.fieldErrors ?? {};

  return (
    <form action={formAction} noValidate className={`space-y-4 ${cardClass}`}>
      <input type="hidden" name="sessionId" value={session.id} />
      <h2 className="text-lg font-semibold text-shine-charcoal">Edit session</h2>

      <FormError message={state.error} />
      <FormSuccess message={state.successMessage} />

      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-1.5">
          <label htmlFor="update-session-date" className={labelClass}>
            Date
          </label>
          <input
            id="update-session-date"
            name="date"
            type="date"
            required
            defaultValue={session.date}
            className={inputClass}
          />
          <FieldError id="update-session-date-error" message={errors.date} />
        </div>
        <div className="space-y-1.5">
          <label htmlFor="update-session-term" className={labelClass}>
            Term (optional)
          </label>
          <select
            id="update-session-term"
            name="termId"
            defaultValue={session.termId ?? ""}
            className={inputClass}
          >
            <option value="">No term</option>
            {terms.map((term) => (
              <option key={term.id} value={term.id}>
                {term.name}
              </option>
            ))}
          </select>
          <FieldError id="update-session-term-error" message={errors.termId} />
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="space-y-1.5">
          <label htmlFor="update-session-start" className={labelClass}>
            Start time
          </label>
          <input
            id="update-session-start"
            name="startTime"
            type="time"
            required
            defaultValue={session.startTime}
            className={inputClass}
          />
          <FieldError id="update-session-start-error" message={errors.startTime} />
        </div>
        <div className="space-y-1.5">
          <label htmlFor="update-session-end" className={labelClass}>
            End time
          </label>
          <input
            id="update-session-end"
            name="endTime"
            type="time"
            required
            defaultValue={session.endTime}
            className={inputClass}
          />
          <FieldError id="update-session-end-error" message={errors.endTime} />
        </div>
        <div className="space-y-1.5">
          <label htmlFor="update-session-capacity" className={labelClass}>
            Capacity
          </label>
          <input
            id="update-session-capacity"
            name="capacity"
            type="number"
            min={1}
            max={100}
            required
            defaultValue={session.capacity}
            className={inputClass}
          />
          <FieldError id="update-session-capacity-error" message={errors.capacity} />
        </div>
        <div className="space-y-1.5">
          <label htmlFor="update-session-status" className={labelClass}>
            Status
          </label>
          <select
            id="update-session-status"
            name="status"
            defaultValue={session.status}
            className={inputClass}
          >
            {SESSION_STATUSES.map((code) => (
              <option key={code} value={code}>
                {SESSION_STATUS_LABELS[code]}
              </option>
            ))}
          </select>
          <FieldError id="update-session-status-error" message={errors.status} />
        </div>
      </div>

      <button type="submit" disabled={isPending} className={primaryButtonClass}>
        {isPending ? "Saving changes…" : "Save session"}
      </button>
    </form>
  );
}
