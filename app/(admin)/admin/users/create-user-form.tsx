"use client";

import { useActionState, useEffect, useRef } from "react";
import { ROLE_CODES, ROLE_LABELS } from "@/src/modules/identity/domain/roles";
import { createUserAction, type CreateUserFormState } from "./actions";

const initialState: CreateUserFormState = {};

function FieldError({ id, message }: { id: string; message?: string }) {
  if (!message) {
    return null;
  }
  return (
    <p id={id} className="text-sm text-red-700">
      {message}
    </p>
  );
}

export function CreateUserForm() {
  const [state, formAction, isPending] = useActionState<CreateUserFormState, FormData>(
    createUserAction,
    initialState,
  );
  const formRef = useRef<HTMLFormElement>(null);

  useEffect(() => {
    if (state.successMessage) {
      formRef.current?.reset();
    }
  }, [state.successMessage]);

  const fieldErrors = state.fieldErrors ?? {};

  return (
    <form
      ref={formRef}
      action={formAction}
      noValidate
      className="space-y-4 rounded-2xl border border-shine-sky bg-white p-5 shadow-sm"
    >
      <div>
        <h2 className="text-lg font-semibold text-shine-charcoal">Create account</h2>
        <p className="mt-1 text-sm text-shine-charcoal/70">
          Accounts are created by admins only. The user can assign multiple roles.
        </p>
      </div>

      {state.error ? (
        <p
          role="alert"
          className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700"
        >
          {state.error}
        </p>
      ) : null}

      {state.successMessage ? (
        <p
          role="status"
          className="rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-sm text-emerald-800"
        >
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
            aria-invalid={Boolean(fieldErrors.displayName)}
            aria-describedby={fieldErrors.displayName ? "displayName-error" : undefined}
            className="w-full rounded-lg border border-shine-charcoal/20 px-3 py-2 text-base outline-none focus:border-shine-royal focus:ring-2 focus:ring-shine-royal/20"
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
            aria-invalid={Boolean(fieldErrors.email)}
            aria-describedby={fieldErrors.email ? "email-error" : undefined}
            className="w-full rounded-lg border border-shine-charcoal/20 px-3 py-2 text-base outline-none focus:border-shine-royal focus:ring-2 focus:ring-shine-royal/20"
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
          aria-invalid={Boolean(fieldErrors.password)}
          aria-describedby={fieldErrors.password ? "password-error" : "password-hint"}
          className="w-full rounded-lg border border-shine-charcoal/20 px-3 py-2 text-base outline-none focus:border-shine-royal focus:ring-2 focus:ring-shine-royal/20 sm:max-w-md"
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
                type="checkbox"
                name="roles"
                value={code}
                className="size-4 accent-shine-royal"
              />
              {ROLE_LABELS[code]}
            </label>
          ))}
        </div>
        <FieldError id="roles-error" message={fieldErrors.roles} />
      </fieldset>

      <button
        type="submit"
        disabled={isPending}
        className="rounded-lg bg-shine-royal px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-shine-royal-dark disabled:cursor-not-allowed disabled:opacity-60"
      >
        {isPending ? "Creating account…" : "Create account"}
      </button>
    </form>
  );
}
