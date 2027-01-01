"use client";

import { useActionState, useState } from "react";
import { updateTutorAction } from "@/app/(admin)/admin/tutors/actions";
import { FieldError, FormError, FormSuccess } from "@/components/forms/feedback";
import { cardClass, inputClass, labelClass, primaryButtonClass } from "@/components/forms/styles";
import type { ActionFormState } from "@/src/shared/forms/types";

export function UpdateTutorForm({
  tutorProfileId,
  displayName,
  contactNumber,
}: {
  tutorProfileId: string;
  displayName: string;
  contactNumber: string;
}) {
  const [state, formAction, isPending] = useActionState<ActionFormState, FormData>(
    updateTutorAction,
    {},
  );
  const [name, setName] = useState(displayName);
  const [contact, setContact] = useState(contactNumber);
  const errors = state.fieldErrors ?? {};

  return (
    <form action={formAction} noValidate className={`space-y-4 ${cardClass}`}>
      <input type="hidden" name="tutorProfileId" value={tutorProfileId} />
      <h2 className="text-lg font-semibold text-shine-charcoal">Tutor profile</h2>

      <FormError message={state.error} />
      <FormSuccess message={state.successMessage} />

      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-1.5">
          <label htmlFor="update-tutor-name" className={labelClass}>
            Name
          </label>
          <input
            id="update-tutor-name"
            name="displayName"
            type="text"
            required
            value={name}
            onChange={(event) => setName(event.target.value)}
            className={inputClass}
          />
          <FieldError id="update-tutor-name-error" message={errors.displayName} />
        </div>
        <div className="space-y-1.5">
          <label htmlFor="update-tutor-contact" className={labelClass}>
            Contact number
          </label>
          <input
            id="update-tutor-contact"
            name="contactNumber"
            type="tel"
            required
            value={contact}
            onChange={(event) => setContact(event.target.value)}
            className={inputClass}
          />
          <FieldError id="update-tutor-contact-error" message={errors.contactNumber} />
        </div>
      </div>

      <button type="submit" disabled={isPending} className={primaryButtonClass}>
        {isPending ? "Saving changes…" : "Save tutor"}
      </button>
    </form>
  );
}
