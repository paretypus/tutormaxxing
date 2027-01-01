"use client";

import { useActionState, useState } from "react";
import { updateAcademicYearAction } from "@/app/(admin)/admin/academic-years/actions";
import { FieldError, FormError, FormSuccess } from "@/components/forms/feedback";
import { useFormResetKey } from "@/components/forms/form-reset";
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
  const formResetKey = useFormResetKey(state);
  const [yearName, setYearName] = useState(name);
  const [yearStatus, setYearStatus] = useState(status);
  const [yearStartDate, setYearStartDate] = useState(startDate);
  const [yearEndDate, setYearEndDate] = useState(endDate);
  const [sessionDefaultCapacity, setSessionDefaultCapacity] = useState(
    String(settings.sessionDefaultCapacity),
  );
  const [tutorMinSessionsPerMonth, setTutorMinSessionsPerMonth] = useState(
    String(settings.tutorMinSessionsPerMonth),
  );
  const [studentMinSessions, setStudentMinSessions] = useState(String(settings.studentMinSessions));
  const [attendanceRequiredPercentage, setAttendanceRequiredPercentage] = useState(
    String(settings.attendanceRequiredPercentage),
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
            value={yearName}
            onChange={(event) => setYearName(event.target.value)}
            className={inputClass}
          />
          <FieldError id="update-year-name-error" message={errors.name} />
        </div>
        <div className="space-y-1.5">
          <label htmlFor="update-year-status" className={labelClass}>
            Status
          </label>
          <select
            key={formResetKey}
            id="update-year-status"
            name="status"
            value={yearStatus}
            onChange={(event) => setYearStatus(event.target.value as AcademicYearStatus)}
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
            value={yearStartDate}
            onChange={(event) => setYearStartDate(event.target.value)}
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
            value={yearEndDate}
            onChange={(event) => setYearEndDate(event.target.value)}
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
            value={sessionDefaultCapacity}
            onChange={(event) => setSessionDefaultCapacity(event.target.value)}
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
            value={tutorMinSessionsPerMonth}
            onChange={(event) => setTutorMinSessionsPerMonth(event.target.value)}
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
            value={studentMinSessions}
            onChange={(event) => setStudentMinSessions(event.target.value)}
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
            value={attendanceRequiredPercentage}
            onChange={(event) => setAttendanceRequiredPercentage(event.target.value)}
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
