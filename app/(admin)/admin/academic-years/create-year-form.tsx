"use client";

import { useActionState, useState } from "react";
import { createAcademicYearAction } from "@/app/(admin)/admin/academic-years/actions";
import { FieldError, FormError } from "@/components/forms/feedback";
import { cardClass, inputClass, labelClass, primaryButtonClass } from "@/components/forms/styles";
import type { ActionFormState } from "@/src/shared/forms/types";

const initialState: ActionFormState = {};

export function CreateAcademicYearForm() {
  const [state, formAction, isPending] = useActionState<ActionFormState, FormData>(
    createAcademicYearAction,
    initialState,
  );
  const [name, setName] = useState("");
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [sessionDefaultCapacity, setSessionDefaultCapacity] = useState("7");
  const [tutorMinSessionsPerMonth, setTutorMinSessionsPerMonth] = useState("2");
  const [studentMinSessions, setStudentMinSessions] = useState("2");
  const [attendanceRequiredPercentage, setAttendanceRequiredPercentage] = useState("80");
  const [classNames, setClassNames] = useState([""]);
  const errors = state.fieldErrors ?? {};

  return (
    <form action={formAction} noValidate className={`space-y-4 ${cardClass}`}>
      <div>
        <h2 className="text-lg font-semibold text-shine-charcoal">Create academic year</h2>
        <p className="mt-1 page-help">
          Set the year dates, classes and default settings. Terms and sessions can be added afterwards.
        </p>
      </div>

      <FormError message={state.error} />

      <div className="grid gap-4 sm:grid-cols-3">
        <div className="space-y-1.5 sm:col-span-1">
          <label htmlFor="year-name" className={labelClass}>
            Academic year name
          </label>
          <input
            id="year-name"
            name="name"
            type="text"
            required
            placeholder="e.g. 2026–27"
            value={name}
            onChange={(event) => setName(event.target.value)}
            aria-invalid={Boolean(errors.name)}
            aria-describedby={errors.name ? "year-name-error" : undefined}
            className={inputClass}
          />
          <FieldError id="year-name-error" message={errors.name} />
        </div>
        <div className="space-y-1.5">
          <label htmlFor="year-start" className={labelClass}>
            Start date
          </label>
          <input
            id="year-start"
            name="startDate"
            type="date"
            required
            value={startDate}
            onChange={(event) => setStartDate(event.target.value)}
            aria-invalid={Boolean(errors.startDate)}
            aria-describedby={errors.startDate ? "year-start-error" : undefined}
            className={inputClass}
          />
          <FieldError id="year-start-error" message={errors.startDate} />
        </div>
        <div className="space-y-1.5">
          <label htmlFor="year-end" className={labelClass}>
            End date
          </label>
          <input
            id="year-end"
            name="endDate"
            type="date"
            required
            value={endDate}
            onChange={(event) => setEndDate(event.target.value)}
            aria-invalid={Boolean(errors.endDate)}
            aria-describedby={errors.endDate ? "year-end-error" : undefined}
            className={inputClass}
          />
          <FieldError id="year-end-error" message={errors.endDate} />
        </div>
      </div>

      <fieldset className="space-y-3">
        <legend className={labelClass}>Classes</legend>
        <p className="page-help">
          Students and sessions belong to a class. Add at least one class for this year.
        </p>
        {classNames.map((className, index) => (
          <div key={index} className="flex flex-wrap items-end gap-3">
            <div className="min-w-56 flex-1 space-y-1.5">
              <label htmlFor={`year-class-${index}`} className={labelClass}>
                Class name
              </label>
              <input
                id={`year-class-${index}`}
                name="classNames"
                type="text"
                required
                placeholder="e.g. 8PM Class"
                value={className}
                onChange={(event) =>
                  setClassNames((current) =>
                    current.map((value, classIndex) =>
                      classIndex === index ? event.target.value : value,
                    ),
                  )
                }
                aria-invalid={Boolean(errors.classNames || errors[`classNames.${index}`])}
                className={inputClass}
              />
              <FieldError
                id={`year-class-${index}-error`}
                message={errors[`classNames.${index}`] ?? (index === 0 ? errors.classNames : undefined)}
              />
            </div>
            {classNames.length > 1 ? (
              <button
                type="button"
                onClick={() =>
                  setClassNames((current) => current.filter((_, classIndex) => classIndex !== index))
                }
                className="btn btn-soft"
              >
                Remove class {index + 1}
              </button>
            ) : null}
          </div>
        ))}
        <button
          type="button"
          onClick={() => setClassNames((current) => [...current, ""])}
          className="btn btn-soft"
        >
          Add class
        </button>
      </fieldset>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="space-y-1.5">
          <label htmlFor="year-capacity" className={labelClass}>
            Default session capacity
          </label>
          <input
            id="year-capacity"
            name="sessionDefaultCapacity"
            type="number"
            min={1}
            max={100}
            value={sessionDefaultCapacity}
            onChange={(event) => setSessionDefaultCapacity(event.target.value)}
            className={inputClass}
          />
          <FieldError
            id="year-capacity-error"
            message={errors["settings.sessionDefaultCapacity"]}
          />
        </div>
        <div className="space-y-1.5">
          <label htmlFor="year-tutor-min" className={labelClass}>
            Tutor minimum sessions per month
          </label>
          <input
            id="year-tutor-min"
            name="tutorMinSessionsPerMonth"
            type="number"
            min={0}
            max={100}
            value={tutorMinSessionsPerMonth}
            onChange={(event) => setTutorMinSessionsPerMonth(event.target.value)}
            className={inputClass}
          />
          <FieldError
            id="year-tutor-min-error"
            message={errors["settings.tutorMinSessionsPerMonth"]}
          />
        </div>
        <div className="space-y-1.5">
          <label htmlFor="year-student-min" className={labelClass}>
            Student minimum sessions
          </label>
          <input
            id="year-student-min"
            name="studentMinSessions"
            type="number"
            min={0}
            max={100}
            value={studentMinSessions}
            onChange={(event) => setStudentMinSessions(event.target.value)}
            className={inputClass}
          />
          <FieldError id="year-student-min-error" message={errors["settings.studentMinSessions"]} />
        </div>
        <div className="space-y-1.5">
          <label htmlFor="year-attendance" className={labelClass}>
            Required attendance (%)
          </label>
          <input
            id="year-attendance"
            name="attendanceRequiredPercentage"
            type="number"
            min={1}
            max={100}
            value={attendanceRequiredPercentage}
            onChange={(event) => setAttendanceRequiredPercentage(event.target.value)}
            className={inputClass}
          />
          <FieldError
            id="year-attendance-error"
            message={errors["settings.attendanceRequiredPercentage"]}
          />
        </div>
      </div>

      <button type="submit" disabled={isPending} className={primaryButtonClass}>
        {isPending ? "Creating academic year…" : "Create academic year"}
      </button>
    </form>
  );
}
