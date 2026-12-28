"use client";

import { useActionState, useEffect, useRef } from "react";
import {
  addTutorYearMembershipAction,
  removeTutorYearMembershipAction,
} from "@/app/(admin)/admin/tutors/actions";
import { FieldError, FormError, FormSuccess } from "@/components/forms/feedback";
import {
  dangerButtonClass,
  inputClass,
  labelClass,
  primaryButtonClass,
} from "@/components/forms/styles";
import type { ActionFormState } from "@/src/shared/forms/types";

export function AddTutorYearMembershipForm({
  tutorProfileId,
  availableYears,
}: {
  tutorProfileId: string;
  availableYears: { id: string; name: string }[];
}) {
  const [state, formAction, isPending] = useActionState<ActionFormState, FormData>(
    addTutorYearMembershipAction,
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
        This tutor is already assigned to every academic year.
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
      <input type="hidden" name="tutorProfileId" value={tutorProfileId} />
      <h3 className="text-sm font-semibold text-shine-charcoal">Add to academic year</h3>

      <FormError message={state.error} />
      <FormSuccess message={state.successMessage} />

      <div className="space-y-1.5 sm:max-w-sm">
        <label htmlFor="tutor-year" className={labelClass}>
          Academic year
        </label>
        <select
          id="tutor-year"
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
        <FieldError id="tutor-year-error" message={errors.academicYearId} />
      </div>

      <button type="submit" disabled={isPending} className={primaryButtonClass}>
        {isPending ? "Adding…" : "Add to year"}
      </button>
    </form>
  );
}

export function RemoveTutorYearMembershipForm({
  tutorProfileId,
  membershipId,
  academicYearName,
}: {
  tutorProfileId: string;
  membershipId: string;
  academicYearName: string;
}) {
  const [state, formAction, isPending] = useActionState<ActionFormState, FormData>(
    removeTutorYearMembershipAction,
    {},
  );

  return (
    <form
      action={formAction}
      onSubmit={(event) => {
        if (!window.confirm(`Remove this tutor from ${academicYearName}?`)) {
          event.preventDefault();
        }
      }}
      className="inline-flex flex-col items-end gap-1"
    >
      <input type="hidden" name="tutorProfileId" value={tutorProfileId} />
      <input type="hidden" name="membershipId" value={membershipId} />
      <button type="submit" disabled={isPending} className={dangerButtonClass}>
        {isPending ? "Removing…" : "Remove"}
      </button>
      <FormError message={state.error} />
    </form>
  );
}
