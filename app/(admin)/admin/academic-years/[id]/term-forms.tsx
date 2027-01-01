"use client";

import { useActionState, useEffect, useState } from "react";
import { createTermAction, deleteTermAction } from "@/app/(admin)/admin/academic-years/actions";
import { FieldError, FormError, FormSuccess } from "@/components/forms/feedback";
import {
  inputClass,
  labelClass,
  primaryButtonClass,
  dangerButtonClass,
} from "@/components/forms/styles";
import type { ActionFormState } from "@/src/shared/forms/types";

export function CreateTermForm({ academicYearId }: { academicYearId: string }) {
  const [state, formAction, isPending] = useActionState<ActionFormState, FormData>(
    createTermAction,
    {},
  );
  const [name, setName] = useState("");
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const errors = state.fieldErrors ?? {};

  useEffect(() => {
    if (state.successMessage) {
      setName("");
      setStartDate("");
      setEndDate("");
    }
  }, [state.successMessage]);

  return (
    <form action={formAction} noValidate className="inset space-y-3">
      <input type="hidden" name="academicYearId" value={academicYearId} />
      <h3 className="text-sm font-semibold text-shine-charcoal">Add term</h3>

      <FormError message={state.error} />
      <FormSuccess message={state.successMessage} />

      <div className="grid gap-3 sm:grid-cols-3">
        <div className="space-y-1.5">
          <label htmlFor="term-name" className={labelClass}>
            Term name
          </label>
          <input
            id="term-name"
            name="name"
            type="text"
            required
            placeholder="e.g. Term 1"
            value={name}
            onChange={(event) => setName(event.target.value)}
            className={inputClass}
          />
          <FieldError id="term-name-error" message={errors.name} />
        </div>
        <div className="space-y-1.5">
          <label htmlFor="term-start" className={labelClass}>
            Start date
          </label>
          <input
            id="term-start"
            name="startDate"
            type="date"
            required
            value={startDate}
            onChange={(event) => setStartDate(event.target.value)}
            className={inputClass}
          />
          <FieldError id="term-start-error" message={errors.startDate} />
        </div>
        <div className="space-y-1.5">
          <label htmlFor="term-end" className={labelClass}>
            End date
          </label>
          <input
            id="term-end"
            name="endDate"
            type="date"
            required
            value={endDate}
            onChange={(event) => setEndDate(event.target.value)}
            className={inputClass}
          />
          <FieldError id="term-end-error" message={errors.endDate} />
        </div>
      </div>

      <button type="submit" disabled={isPending} className={primaryButtonClass}>
        {isPending ? "Adding term…" : "Add term"}
      </button>
    </form>
  );
}

export function DeleteTermForm({
  academicYearId,
  termId,
  termName,
}: {
  academicYearId: string;
  termId: string;
  termName: string;
}) {
  const [state, formAction, isPending] = useActionState<ActionFormState, FormData>(
    deleteTermAction,
    {},
  );

  return (
    <form
      action={formAction}
      onSubmit={(event) => {
        if (!window.confirm(`Delete term "${termName}"?`)) {
          event.preventDefault();
        }
      }}
      className="inline-flex flex-col items-end gap-1"
    >
      <input type="hidden" name="academicYearId" value={academicYearId} />
      <input type="hidden" name="termId" value={termId} />
      <button type="submit" disabled={isPending} className={dangerButtonClass}>
        {isPending ? "Deleting…" : "Delete"}
      </button>
      <FormError message={state.error} />
    </form>
  );
}
