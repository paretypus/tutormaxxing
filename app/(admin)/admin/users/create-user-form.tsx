"use client";

import { useActionState, useEffect, useState } from "react";
import { useFormResetKey } from "@/components/forms/form-reset";
import { ROLE_CODES, ROLE_LABELS, type RoleCode } from "@/src/modules/identity/domain/roles";
import { createUserAction, type CreateUserFormState } from "./actions";

const initialState: CreateUserFormState = {};

function FieldError({ id, message }: { id: string; message?: string }) {
  if (!message) {
    return null;
  }
  return (
    <p id={id} className="text-sm font-semibold text-shine-error">
      {message}
    </p>
  );
}

export function CreateUserForm() {
  const [state, formAction, isPending] = useActionState<CreateUserFormState, FormData>(
    createUserAction,
    initialState,
  );
  const formResetKey = useFormResetKey(state);
  const [displayName, setDisplayName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [roles, setRoles] = useState<RoleCode[]>([]);

  useEffect(() => {
    if (state.successMessage) {
      setDisplayName("");
      setEmail("");
      setPassword("");
      setRoles([]);
    }
  }, [state.successMessage]);

  const fieldErrors = state.fieldErrors ?? {};

  function toggleRole(code: RoleCode) {
    setRoles((current) =>
      current.includes(code) ? current.filter((role) => role !== code) : [...current, code],
    );
  }

  return (
    <form action={formAction} noValidate className="card space-y-4">
      <div>
        <h2 className="text-lg font-semibold text-shine-charcoal">Create account</h2>
        <p className="mt-1 page-help">
          Accounts are created by admins only. The user can assign multiple roles.
        </p>
      </div>

      {state.error ? (
        <p role="alert" className="alert-error">
          {state.error}
        </p>
      ) : null}

      {state.successMessage ? (
        <p role="status" className="alert-success">
          {state.successMessage}
        </p>
      ) : null}

      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-1.5">
          <label htmlFor="displayName" className="block text-sm font-medium text-shine-charcoal">
            Name
          </label>
          <input
            id="displayName"
            name="displayName"
            type="text"
            autoComplete="name"
            required
            value={displayName}
            onChange={(event) => setDisplayName(event.target.value)}
            aria-invalid={Boolean(fieldErrors.displayName)}
            aria-describedby={fieldErrors.displayName ? "displayName-error" : undefined}
            className="field-input"
          />
          <FieldError id="displayName-error" message={fieldErrors.displayName} />
        </div>

        <div className="space-y-1.5">
          <label htmlFor="email" className="block text-sm font-medium text-shine-charcoal">
            Email
          </label>
          <input
            id="email"
            name="email"
            type="email"
            autoComplete="off"
            required
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            aria-invalid={Boolean(fieldErrors.email)}
            aria-describedby={fieldErrors.email ? "email-error" : undefined}
            className="field-input"
          />
          <FieldError id="email-error" message={fieldErrors.email} />
        </div>
      </div>

      <div className="space-y-1.5">
        <label htmlFor="password" className="block text-sm font-medium text-shine-charcoal">
          Temporary password
        </label>
        <input
          id="password"
          name="password"
          type="password"
          autoComplete="new-password"
          required
          minLength={8}
          value={password}
          onChange={(event) => setPassword(event.target.value)}
          aria-invalid={Boolean(fieldErrors.password)}
          aria-describedby={fieldErrors.password ? "password-error" : "password-hint"}
          className="field-input"
        />
        <p id="password-hint" className="text-xs text-shine-charcoal/60">
          At least 8 characters. Share it with the user securely.
        </p>
        <FieldError id="password-error" message={fieldErrors.password} />
      </div>

      <fieldset
        className="space-y-2"
        aria-describedby={fieldErrors.roles ? "roles-error" : undefined}
      >
        <legend className="text-sm font-medium text-shine-charcoal">Roles</legend>
        <div className="flex flex-wrap gap-4">
          {ROLE_CODES.map((code) => (
            <label key={code} className="flex items-center gap-2 text-sm text-shine-charcoal">
              <input
                key={`${code}-${formResetKey}`}
                type="checkbox"
                name="roles"
                value={code}
                checked={roles.includes(code)}
                onChange={() => toggleRole(code)}
                className="size-4 accent-shine-royal"
              />
              {ROLE_LABELS[code]}
            </label>
          ))}
        </div>
        <FieldError id="roles-error" message={fieldErrors.roles} />
      </fieldset>

      <button type="submit" disabled={isPending} className="btn">
        {isPending ? "Creating account…" : "Create account"}
      </button>
    </form>
  );
}
