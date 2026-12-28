"use client";

import { useActionState } from "react";
import { updateAcademicYearAction } from "@/app/(admin)/admin/academic-years/actions";
import { FieldError, FormError, FormSuccess } from "@/components/forms/feedback";
import { cardClass, inputClass, labelClass, primaryButtonClass } from "@/components/forms/styles";
import {
  ACADEMIC_YEAR_STATUSES,
  ACADEMIC_YEAR_STATUS_LABELS,
  type AcademicYearStatus,
} from "@/src/modules/academic-years/domain/status";
import type { YearSettings } from "@/src/modules/academic-years/validation/schemas";
import type { ActionFormState } from "@/src/shared/forms/types";

export function UpdateAcademicYearForm({
  academicYearId,
  name,
  startDate,
  endDate,
  status,
  settings,
}: {
  academicYearId: string;
  name: string;
  startDate: string;
  endDate: string;
  status: AcademicYearStatus;
  settings: YearSettings;
}) {
  const [state, formAction, isPending] = useActionState<ActionFormState, FormData>(
    updateAcademicYearAction,
    {},
  );
  const errors = state.fieldErrors ?? {};

  return (
    <form action={formAction} noValidate className={`space-y-4 ${cardClass}`}>
      <input type="hidden" name="academicYearId" value={academicYearId} />
      <h2 className="text-lg font-semibold text-shine-charcoal">Year details &amp; settings</h2>

      <FormError message={state.error} />
      <FormSuccess message={state.successMessage} />

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="space-y-1.5">
          <label htmlFor="update-year-name" className={labelClass}>
            Academic year name
          </label>
          <input
            id="update-year-name"
            name="name"
            type="text"
            required
            defaultValue={name}
            className={inputClass}
          />
          <FieldError id="update-year-name-error" message={errors.name} />
        </div>
        <div className="space-y-1.5">
          <label htmlFor="update-year-status" className={labelClass}>
            Status
          </label>
          <select
            id="update-year-status"
            name="status"
            defaultValue={status}
            className={inputClass}
          >
            {ACADEMIC_YEAR_STATUSES.map((code) => (
              <option key={code} value={code}>
                {ACADEMIC_YEAR_STATUS_LABELS[code]}
              </option>
            ))}
          </select>
        </div>
        <div className="space-y-1.5">
          <label htmlFor="update-year-start" className={labelClass}>
            Start date
          </label>
          <input
            id="update-year-start"
            name="startDate"
            type="date"
            required
            defaultValue={startDate}
            className={inputClass}
          />
          <FieldError id="update-year-start-error" message={errors.startDate} />
        </div>
        <div className="space-y-1.5">
          <label htmlFor="update-year-end" className={labelClass}>
            End date
          </label>
          <input
            id="update-year-end"
            name="endDate"
            type="date"
            required
            defaultValue={endDate}
            className={inputClass}
          />
          <FieldError id="update-year-end-error" message={errors.endDate} />
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="space-y-1.5">
          <label htmlFor="update-year-capacity" className={labelClass}>
            Default session capacity
          </label>
          <input
            id="update-year-capacity"
            name="sessionDefaultCapacity"
            type="number"
            min={1}
            max={100}
            defaultValue={settings.sessionDefaultCapacity}
            className={inputClass}
          />
          <FieldError
            id="update-year-capacity-error"
            message={errors["settings.sessionDefaultCapacity"]}
          />
        </div>
        <div className="space-y-1.5">
          <label htmlFor="update-year-tutor-min" className={labelClass}>
            Tutor minimum sessions per month
          </label>
          <input
            id="update-year-tutor-min"
            name="tutorMinSessionsPerMonth"
            type="number"
            min={0}
            max={100}
            defaultValue={settings.tutorMinSessionsPerMonth}
            className={inputClass}
          />
        </div>
        <div className="space-y-1.5">
          <label htmlFor="update-year-student-min" className={labelClass}>
            Student minimum sessions
          </label>
          <input
            id="update-year-student-min"
            name="studentMinSessions"
            type="number"
            min={0}
            max={100}
            defaultValue={settings.studentMinSessions}
            className={inputClass}
          />
        </div>
        <div className="space-y-1.5">
          <label htmlFor="update-year-attendance" className={labelClass}>
            Required attendance (%)
          </label>
          <input
            id="update-year-attendance"
            name="attendanceRequiredPercentage"
            type="number"
            min={1}
            max={100}
            defaultValue={settings.attendanceRequiredPercentage}
            className={inputClass}
          />
        </div>
      </div>

      <button type="submit" disabled={isPending} className={primaryButtonClass}>
        {isPending ? "Saving changes…" : "Save academic year"}
      </button>
    </form>
  );
}
