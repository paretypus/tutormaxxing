"use client";

import { useActionState, useState } from "react";
import { createTutorAction } from "@/app/(admin)/admin/tutors/actions";
import { FieldError, FormError } from "@/components/forms/feedback";
import { useFormResetKey } from "@/components/forms/form-reset";
import { cardClass, inputClass, labelClass, primaryButtonClass } from "@/components/forms/styles";
import type { LinkableAccount } from "@/src/modules/tutors";
import type { ActionFormState } from "@/src/shared/forms/types";

export function CreateTutorForm({ accounts }: { accounts: LinkableAccount[] }) {
  const [state, formAction, isPending] = useActionState<ActionFormState, FormData>(
    createTutorAction,
    {},
  );
  const formResetKey = useFormResetKey(state);
  const [accountMode, setAccountMode] = useState<"new" | "existing">("new");
  const [contactNumber, setContactNumber] = useState("");
  const [userId, setUserId] = useState("");
  const [displayName, setDisplayName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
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
            key={`account-mode-${formResetKey}`}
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
            value={contactNumber}
            onChange={(event) => setContactNumber(event.target.value)}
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
          <select
            key={`user-${formResetKey}`}
            id="tutor-user"
            name="userId"
            value={userId}
            onChange={(event) => setUserId(event.target.value)}
            required
            className={inputClass}
          >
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
            Only unlinked accounts with the Tutor role are listed.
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
              value={displayName}
              onChange={(event) => setDisplayName(event.target.value)}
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
              value={email}
              onChange={(event) => setEmail(event.target.value)}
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
              value={password}
              onChange={(event) => setPassword(event.target.value)}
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
