"use client";

import { useActionState, useState } from "react";
import { createStudentAction } from "@/app/(admin)/admin/students/actions";
import { FieldError, FormError } from "@/components/forms/feedback";
import { useFormResetKey } from "@/components/forms/form-reset";
import { cardClass, inputClass, labelClass, primaryButtonClass } from "@/components/forms/styles";
import type { LinkableStudentAccount } from "@/src/modules/students";
import type { ActionFormState } from "@/src/shared/forms/types";
import { StudentProfileFields } from "../profile-fields";

export function CreateStudentForm({ accounts }: { accounts: LinkableStudentAccount[] }) {
  const [state, formAction, isPending] = useActionState<ActionFormState, FormData>(
    createStudentAction,
    {},
  );
  const formResetKey = useFormResetKey(state);
  const [accountMode, setAccountMode] = useState<"none" | "new" | "existing">("none");
  const [userId, setUserId] = useState("");
  const [loginEmail, setLoginEmail] = useState("");
  const [loginPassword, setLoginPassword] = useState("");
  const errors = state.fieldErrors ?? {};

  return (
    <form action={formAction} noValidate className={`space-y-5 ${cardClass}`}>
      <FormError message={state.error} />

      <StudentProfileFields errors={errors} resetKey={formResetKey} />

      <fieldset className="inset space-y-3">
        <legend className="px-1 text-sm font-semibold text-shine-charcoal">Student login</legend>
        <div className="space-y-1.5">
          <label htmlFor="student-account-mode" className={labelClass}>
            Account setup
          </label>
          <select
            key={`account-mode-${formResetKey}`}
            id="student-account-mode"
            name="accountMode"
            value={accountMode}
            onChange={(event) => {
              const next = event.target.value;
              setAccountMode(next === "new" || next === "existing" ? next : "none");
            }}
            className={inputClass}
          >
            <option value="none">No login</option>
            <option value="new">Create a new login</option>
            <option value="existing" disabled={accounts.length === 0}>
              Link an existing account{accounts.length === 0 ? " (none available)" : ""}
            </option>
          </select>
          <FieldError id="student-account-mode-error" message={errors.accountMode} />
        </div>

        {accountMode === "existing" ? (
          <div className="space-y-1.5">
            <label htmlFor="student-user" className={labelClass}>
              Existing account
            </label>
            <select
              key={`user-${formResetKey}`}
              id="student-user"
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
              Only unlinked accounts with the Student role are listed.
            </p>
            <FieldError id="student-user-error" message={errors.userId} />
          </div>
        ) : null}

        {accountMode === "new" ? (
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
                value={loginEmail}
                onChange={(event) => setLoginEmail(event.target.value)}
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
                value={loginPassword}
                onChange={(event) => setLoginPassword(event.target.value)}
                aria-describedby={errors.loginPassword ? "student-login-password-error" : undefined}
                className={inputClass}
              />
              <FieldError id="student-login-password-error" message={errors.loginPassword} />
            </div>
          </div>
        ) : null}
      </fieldset>

      <button type="submit" disabled={isPending} className={primaryButtonClass}>
        {isPending ? "Creating student…" : "Create student"}
      </button>
    </form>
  );
}
