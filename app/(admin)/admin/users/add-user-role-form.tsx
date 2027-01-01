"use client";

import { useActionState } from "react";
import { ROLE_CODES, ROLE_LABELS, type RoleCode } from "@/src/modules/identity/domain/roles";
import { addUserRoleAction, type CreateUserFormState } from "./actions";

export function AddUserRoleForm({
  userId,
  currentRoles,
}: {
  userId: string;
  currentRoles: RoleCode[];
}) {
  const missingRoles = ROLE_CODES.filter((role) => !currentRoles.includes(role));
  const [state, formAction, isPending] = useActionState<CreateUserFormState, FormData>(
    addUserRoleAction,
    {},
  );

  if (missingRoles.length === 0) {
    return null;
  }

  return (
    <form action={formAction} className="mt-2 flex flex-wrap items-end gap-2">
      <input type="hidden" name="userId" value={userId} />
      <div className="space-y-1.5">
        <label className="field-label" htmlFor={`add-role-${userId}`}>
          Add role
        </label>
        <select
          id={`add-role-${userId}`}
          name="role"
          className="field-input"
          defaultValue={missingRoles[0]}
        >
          {missingRoles.map((role) => (
            <option key={role} value={role}>
              {ROLE_LABELS[role]}
            </option>
          ))}
        </select>
      </div>
      <button type="submit" disabled={isPending} className="btn btn-soft">
        {isPending ? "Adding…" : "Add role"}
      </button>
      {state.error ? <p className="text-sm font-semibold text-shine-error">{state.error}</p> : null}
      {state.successMessage ? (
        <p className="text-sm font-semibold text-shine-success">{state.successMessage}</p>
      ) : null}
    </form>
  );
}
