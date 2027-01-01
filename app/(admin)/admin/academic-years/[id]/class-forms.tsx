"use client";

import { useActionState, useEffect, useState } from "react";
import {
  createClassAction,
  deleteClassAction,
  renameClassAction,
} from "@/app/(admin)/admin/academic-years/actions";
import { FieldError, FormError, FormSuccess } from "@/components/forms/feedback";
import {
  dangerButtonClass,
  inputClass,
  labelClass,
  primaryButtonClass,
  secondaryButtonClass,
} from "@/components/forms/styles";
import type { ActionFormState } from "@/src/shared/forms/types";

export function CreateClassForm({ academicYearId }: { academicYearId: string }) {
  const [state, formAction, isPending] = useActionState<ActionFormState, FormData>(
    createClassAction,
    {},
  );
  const [name, setName] = useState("");
  const errors = state.fieldErrors ?? {};

  useEffect(() => {
    if (state.successMessage) {
      setName("");
    }
  }, [state.successMessage]);

  return (
    <form action={formAction} noValidate className="inset space-y-3">
      <input type="hidden" name="academicYearId" value={academicYearId} />
      <h3 className="text-sm font-semibold text-shine-charcoal">Add class</h3>

      <FormError message={state.error} />
      <FormSuccess message={state.successMessage} />

      <div className="space-y-1.5 sm:max-w-sm">
        <label htmlFor="class-name" className={labelClass}>
          Class name
        </label>
        <input
          id="class-name"
          name="name"
          type="text"
          required
          placeholder="e.g. 7PM Class"
          value={name}
          onChange={(event) => setName(event.target.value)}
          className={inputClass}
        />
        <FieldError id="class-name-error" message={errors.name} />
      </div>

      <button type="submit" disabled={isPending} className={primaryButtonClass}>
        {isPending ? "Adding class…" : "Add class"}
      </button>
    </form>
  );
}

export function RenameClassForm({
  academicYearId,
  classId,
  className,
}: {
  academicYearId: string;
  classId: string;
  className: string;
}) {
  const [state, formAction, isPending] = useActionState<ActionFormState, FormData>(
    renameClassAction,
    {},
  );
  const [name, setName] = useState(className);
  const errors = state.fieldErrors ?? {};

  useEffect(() => {
    setName(className);
  }, [className]);

  return (
    <form action={formAction} noValidate className="flex flex-wrap items-end gap-2">
      <input type="hidden" name="academicYearId" value={academicYearId} />
      <input type="hidden" name="classId" value={classId} />
      <div className="space-y-1.5">
        <label htmlFor={`rename-class-${classId}`} className={labelClass}>
          Rename
        </label>
        <input
          id={`rename-class-${classId}`}
          name="name"
          type="text"
          required
          value={name}
          onChange={(event) => setName(event.target.value)}
          className={inputClass}
        />
        <FieldError id={`rename-class-${classId}-error`} message={errors.name} />
      </div>
      <button type="submit" disabled={isPending} className={secondaryButtonClass}>
        {isPending ? "Saving…" : "Save name"}
      </button>
      <FormError message={state.error} />
      <FormSuccess message={state.successMessage} />
    </form>
  );
}

export function DeleteClassForm({
  academicYearId,
  classId,
  className,
}: {
  academicYearId: string;
  classId: string;
  className: string;
}) {
  const [state, formAction, isPending] = useActionState<ActionFormState, FormData>(
    deleteClassAction,
    {},
  );

  return (
    <form
      action={formAction}
      onSubmit={(event) => {
        if (!window.confirm(`Delete class "${className}"?`)) {
          event.preventDefault();
        }
      }}
      className="inline-flex flex-col items-end gap-1"
    >
      <input type="hidden" name="academicYearId" value={academicYearId} />
      <input type="hidden" name="classId" value={classId} />
      <button type="submit" disabled={isPending} className={dangerButtonClass}>
        {isPending ? "Deleting…" : "Delete"}
      </button>
      <FormError message={state.error} />
    </form>
  );
}
