"use client";

import { useActionState } from "react";
import { createStudentAction } from "@/app/(admin)/admin/students/actions";
import { FieldError, FormError } from "@/components/forms/feedback";
import { cardClass, inputClass, labelClass, primaryButtonClass } from "@/components/forms/styles";
import type { ActionFormState } from "@/src/shared/forms/types";
import { StudentProfileFields } from "../profile-fields";

export function CreateStudentForm() {
  const [state, formAction, isPending] = useActionState<ActionFormState, FormData>(
    createStudentAction,
    {},
  );
  const errors = state.fieldErrors ?? {};

  return (
    <form action={formAction} noValidate className={`space-y-5 ${cardClass}`}>
      <FormError message={state.error} />

      <StudentProfileFields errors={errors} />

      <fieldset className="space-y-3 rounded-xl border border-shine-sky bg-shine-mist/60 p-4">
        <legend className="px-1 text-sm font-semibold text-shine-charcoal">
          Student login (optional)
        </legend>
        <p className="text-xs text-shine-charcoal/60">
          Provide both fields to create a student login account. Leave both blank to keep a profile
          without login.
        </p>
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-1.5">
            <label htmlFor="student-login-email" className={labelClass}>
              Login email (optional)
            </label>
            <input
              id="student-login-email"
              name="loginEmail"
              type="email"
              autoComplete="off"
              aria-describedby={errors.loginEmail ? "student-login-email-error" : undefined}
              className={inputClass}
            />
            <FieldError id="student-login-email-error" message={errors.loginEmail} />
          </div>
          <div className="space-y-1.5">
            <label htmlFor="student-login-password" className={labelClass}>
              Login password (optional)
            </label>
            <input
              id="student-login-password"
              name="loginPassword"
              type="password"
              minLength={8}
              autoComplete="new-password"
              aria-describedby={errors.loginPassword ? "student-login-password-error" : undefined}
              className={inputClass}
            />
            <FieldError id="student-login-password-error" message={errors.loginPassword} />
          </div>
        </div>
      </fieldset>

      <button type="submit" disabled={isPending} className={primaryButtonClass}>
        {isPending ? "Creating student…" : "Create student"}
      </button>
    </form>
  );
}
