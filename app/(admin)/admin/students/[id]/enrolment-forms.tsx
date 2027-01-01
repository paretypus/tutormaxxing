"use client";

import { useActionState, useEffect, useRef, useState } from "react";
import {
  changeEnrolmentClassAction,
  discontinueEnrolmentAction,
  enrolStudentAction,
} from "@/app/(admin)/admin/students/actions";
import { FieldError, FormError, FormSuccess } from "@/components/forms/feedback";
import {
  dangerButtonClass,
  inputClass,
  labelClass,
  primaryButtonClass,
  secondaryButtonClass,
} from "@/components/forms/styles";
import type { ActionFormState } from "@/src/shared/forms/types";

export function AddEnrolmentForm({
  studentProfileId,
  availableYears,
}: {
  studentProfileId: string;
  availableYears: { id: string; name: string; classes: { id: string; name: string }[] }[];
}) {
  const [state, formAction, isPending] = useActionState<ActionFormState, FormData>(
    enrolStudentAction,
    {},
  );
  const formRef = useRef<HTMLFormElement>(null);
  const [yearId, setYearId] = useState("");
  const [classId, setClassId] = useState("");
  const errors = state.fieldErrors ?? {};
  const selectedYear = availableYears.find((year) => year.id === yearId);

  useEffect(() => {
    if (state.successMessage) {
      formRef.current?.reset();
      setYearId("");
      setClassId("");
    }
  }, [state.successMessage]);

  if (availableYears.length === 0) {
    return (
      <div className="space-y-3">
        <FormSuccess message={state.successMessage} />
        <p className="page-help">This student is already enrolled in every academic year.</p>
      </div>
    );
  }

  return (
    <form ref={formRef} action={formAction} noValidate className="inset space-y-3">
      <input type="hidden" name="studentProfileId" value={studentProfileId} />
      <h3 className="text-sm font-semibold text-shine-charcoal">Enrol in academic year</h3>

      <FormError message={state.error} />
      <FormSuccess message={state.successMessage} />

      <div className="grid gap-3 sm:grid-cols-2">
        <div className="space-y-1.5">
          <label htmlFor="enrol-year" className={labelClass}>
            Academic year
          </label>
          <select
            id="enrol-year"
            name="academicYearId"
            value={yearId}
            required
            onChange={(event) => {
              const nextYearId = event.target.value;
              setYearId(nextYearId);
              const nextYear = availableYears.find((year) => year.id === nextYearId);
              setClassId(nextYear?.classes[0]?.id ?? "");
            }}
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
          <FieldError id="enrol-year-error" message={errors.academicYearId} />
        </div>
        <div className="space-y-1.5">
          <label htmlFor="enrol-class" className={labelClass}>
            Class
          </label>
          <select
            id="enrol-class"
            name="classId"
            value={classId}
            required
            onChange={(event) => setClassId(event.target.value)}
            className={inputClass}
          >
            <option value="" disabled>
              Select a class
            </option>
            {(selectedYear?.classes ?? []).map((academicClass) => (
              <option key={academicClass.id} value={academicClass.id}>
                {academicClass.name}
              </option>
            ))}
          </select>
          <FieldError id="enrol-class-error" message={errors.classId} />
        </div>
      </div>

      <button type="submit" disabled={isPending} className={primaryButtonClass}>
        {isPending ? "Enrolling…" : "Enrol student"}
      </button>
    </form>
  );
}

export function ChangeEnrolmentClassForm({
  studentProfileId,
  enrolmentId,
  currentClassId,
  currentClassName,
  classes,
  compact = false,
}: {
  studentProfileId: string;
  enrolmentId: string;
  currentClassId: string;
  currentClassName: string;
  classes: { id: string; name: string }[];
  compact?: boolean;
}) {
  const [state, formAction, isPending] = useActionState<ActionFormState, FormData>(
    changeEnrolmentClassAction,
    {},
  );
  const [classId, setClassId] = useState(currentClassId);
  const errors = state.fieldErrors ?? {};
  const otherClasses = classes.filter((academicClass) => academicClass.id !== currentClassId);

  useEffect(() => {
    setClassId(currentClassId);
  }, [currentClassId]);

  if (otherClasses.length === 0) {
    return (
      <p className="page-help">
        {compact
          ? currentClassName
          : `Current class: ${currentClassName}. Add another class to this year before moving the student.`}
      </p>
    );
  }

  return (
    <form action={formAction} noValidate className="flex flex-wrap items-end gap-2">
      <input type="hidden" name="studentProfileId" value={studentProfileId} />
      <input type="hidden" name="enrolmentId" value={enrolmentId} />
      <div className="space-y-1.5">
        <label htmlFor={`change-class-${enrolmentId}`} className={labelClass}>
          Change class
        </label>
        <select
          id={`change-class-${enrolmentId}`}
          name="classId"
          value={classId === currentClassId ? "" : classId}
          onChange={(event) => setClassId(event.target.value)}
          className={inputClass}
        >
          <option value="" disabled>
            Select a class
          </option>
          {otherClasses.map((academicClass) => (
            <option key={academicClass.id} value={academicClass.id}>
              {academicClass.name}
            </option>
          ))}
        </select>
        <FieldError id={`change-class-${enrolmentId}-error`} message={errors.classId} />
      </div>
      <button
        type="submit"
        disabled={isPending || classId === currentClassId}
        className={secondaryButtonClass}
      >
        {isPending ? "Saving…" : "Move class"}
      </button>
      <FormError message={state.error} />
      <FormSuccess message={state.successMessage} />
    </form>
  );
}

export function DiscontinueEnrolmentForm({
  studentProfileId,
  enrolmentId,
  academicYearName,
}: {
  studentProfileId: string;
  enrolmentId: string;
  academicYearName: string;
}) {
  const [state, formAction, isPending] = useActionState<ActionFormState, FormData>(
    discontinueEnrolmentAction,
    {},
  );

  return (
    <form
      action={formAction}
      onSubmit={(event) => {
        if (
          !window.confirm(
            `Mark this student as Discontinued for "${academicYearName}"? This preserves their records.`,
          )
        ) {
          event.preventDefault();
        }
      }}
      className="inline-flex flex-col items-end gap-1"
    >
      <input type="hidden" name="studentProfileId" value={studentProfileId} />
      <input type="hidden" name="enrolmentId" value={enrolmentId} />
      <button type="submit" disabled={isPending} className={dangerButtonClass}>
        {isPending ? "Updating…" : "Mark discontinued"}
      </button>
      <FormError message={state.error} />
    </form>
  );
}
