"use client";

import { useActionState, useEffect, useRef } from "react";
import {
  discontinueEnrolmentAction,
  enrolStudentAction,
} from "@/app/(admin)/admin/students/actions";
import { FieldError, FormError, FormSuccess } from "@/components/forms/feedback";
import {
  dangerButtonClass,
  inputClass,
  labelClass,
  primaryButtonClass,
} from "@/components/forms/styles";
import type { ActionFormState } from "@/src/shared/forms/types";

export function AddEnrolmentForm({
  studentProfileId,
  availableYears,
}: {
  studentProfileId: string;
  availableYears: { id: string; name: string }[];
}) {
  const [state, formAction, isPending] = useActionState<ActionFormState, FormData>(
    enrolStudentAction,
    {},
  );
  const formRef = useRef<HTMLFormElement>(null);
  const errors = state.fieldErrors ?? {};

  useEffect(() => {
    if (state.successMessage) {
      formRef.current?.reset();
    }
  }, [state.successMessage]);

  if (availableYears.length === 0) {
    return (
      <p className="text-sm text-shine-charcoal/70">
        This student is already enrolled in every academic year.
      </p>
    );
  }

  return (
    <form
      ref={formRef}
      action={formAction}
      noValidate
      className="space-y-3 rounded-xl border border-shine-sky bg-shine-mist/60 p-4"
    >
      <input type="hidden" name="studentProfileId" value={studentProfileId} />
      <h3 className="text-sm font-semibold text-shine-charcoal">Enrol in academic year</h3>

      <FormError message={state.error} />
      <FormSuccess message={state.successMessage} />

      <div className="space-y-1.5 sm:max-w-sm">
        <label htmlFor="enrol-year" className={labelClass}>
          Academic year
        </label>
        <select
          id="enrol-year"
          name="academicYearId"
          defaultValue=""
          required
          className={inputClass}
        >
          <option value="" disabled>
            Select an academic year
          </option>
          {availableYears.map((year) => (
            <option key={year.id} value={year.id}>
              {year.name}
            </option>
          ))}
        </select>
        <FieldError id="enrol-year-error" message={errors.academicYearId} />
      </div>

      <button type="submit" disabled={isPending} className={primaryButtonClass}>
        {isPending ? "Enrolling…" : "Enrol student"}
      </button>
    </form>
  );
}

export function DiscontinueEnrolmentForm({
  studentProfileId,
  enrolmentId,
  academicYearName,
}: {
  studentProfileId: string;
  enrolmentId: string;
  academicYearName: string;
}) {
  const [state, formAction, isPending] = useActionState<ActionFormState, FormData>(
    discontinueEnrolmentAction,
    {},
  );

  return (
    <form
      action={formAction}
      onSubmit={(event) => {
        if (
          !window.confirm(
            `Mark this student as Discontinued for "${academicYearName}"? This preserves their records.`,
          )
        ) {
          event.preventDefault();
        }
      }}
      className="inline-flex flex-col items-end gap-1"
    >
      <input type="hidden" name="studentProfileId" value={studentProfileId} />
      <input type="hidden" name="enrolmentId" value={enrolmentId} />
      <button type="submit" disabled={isPending} className={dangerButtonClass}>
        {isPending ? "Updating…" : "Mark discontinued"}
      </button>
      <FormError message={state.error} />
    </form>
  );
}
