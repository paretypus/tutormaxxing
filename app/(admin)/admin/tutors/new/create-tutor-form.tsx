"use client";

import { useActionState, useState } from "react";
import { createTutorAction } from "@/app/(admin)/admin/tutors/actions";
import { FieldError, FormError } from "@/components/forms/feedback";
import { cardClass, inputClass, labelClass, primaryButtonClass } from "@/components/forms/styles";
import type { LinkableAccount } from "@/src/modules/tutors";
import type { ActionFormState } from "@/src/shared/forms/types";

export function CreateTutorForm({ accounts }: { accounts: LinkableAccount[] }) {
  const [state, formAction, isPending] = useActionState<ActionFormState, FormData>(
    createTutorAction,
    {},
  );
  const [accountMode, setAccountMode] = useState<"new" | "existing">("new");
  const errors = state.fieldErrors ?? {};

  return (
    <form action={formAction} noValidate className={`space-y-4 ${cardClass}`}>
      <FormError message={state.error} />

      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-1.5">
          <label htmlFor="tutor-account-mode" className={labelClass}>
            Account setup
          </label>
          <select
            id="tutor-account-mode"
            name="accountMode"
            value={accountMode}
            onChange={(event) =>
              setAccountMode(event.target.value === "existing" ? "existing" : "new")
            }
            className={inputClass}
          >
            <option value="new">Create a new user account</option>
            <option value="existing" disabled={accounts.length === 0}>
              Link an existing account{accounts.length === 0 ? " (none available)" : ""}
            </option>
          </select>
          <FieldError id="tutor-account-mode-error" message={errors.accountMode} />
        </div>

        <div className="space-y-1.5">
          <label htmlFor="tutor-contact" className={labelClass}>
            Contact number
          </label>
          <input
            id="tutor-contact"
            name="contactNumber"
            type="tel"
            required
            className={inputClass}
          />
          <FieldError id="tutor-contact-error" message={errors.contactNumber} />
        </div>
      </div>

      {accountMode === "existing" ? (
        <div className="space-y-1.5">
          <label htmlFor="tutor-user" className={labelClass}>
            Existing account
          </label>
          <select id="tutor-user" name="userId" defaultValue="" required className={inputClass}>
            <option value="" disabled>
              Select an account
            </option>
            {accounts.map((account) => (
              <option key={account.id} value={account.id}>
                {account.displayName} ({account.email}) — {account.roles.join(", ")}
              </option>
            ))}
          </select>
          <p className="text-xs text-shine-charcoal/60">
            Linking an account adds the Tutor role if it is missing. Supports Admin + Tutor
            accounts.
          </p>
          <FieldError id="tutor-user-error" message={errors.userId} />
        </div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-3">
          <div className="space-y-1.5">
            <label htmlFor="tutor-name" className={labelClass}>
              Name
            </label>
            <input
              id="tutor-name"
              name="displayName"
              type="text"
              required
              autoComplete="off"
              className={inputClass}
            />
            <FieldError id="tutor-name-error" message={errors.displayName} />
          </div>
          <div className="space-y-1.5">
            <label htmlFor="tutor-email" className={labelClass}>
              Email
            </label>
            <input
              id="tutor-email"
              name="email"
              type="email"
              required
              autoComplete="off"
              className={inputClass}
            />
            <FieldError id="tutor-email-error" message={errors.email} />
          </div>
          <div className="space-y-1.5">
            <label htmlFor="tutor-password" className={labelClass}>
              Temporary password
            </label>
            <input
              id="tutor-password"
              name="password"
              type="password"
              required
              minLength={8}
              autoComplete="new-password"
              className={inputClass}
            />
            <FieldError id="tutor-password-error" message={errors.password} />
          </div>
        </div>
      )}

      <button type="submit" disabled={isPending} className={primaryButtonClass}>
        {isPending ? "Creating tutor…" : "Create tutor"}
      </button>
    </form>
  );
}
