"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { saveTutorSessionLogAction } from "@/app/(tutor)/tutor/sessions/actions";
import { FieldError, FormError, FormSuccess } from "@/components/forms/feedback";
import { inputClass, labelClass, primaryButtonClass } from "@/components/forms/styles";
import type { AttendanceSource, AttendanceStatus } from "@/src/modules/attendance";

export interface LogFormStudent {
  enrolmentId: string;
  name: string;
  grade: string;
  attendance: {
    status: AttendanceStatus;
    source: AttendanceSource;
    isAdminOverride: boolean;
  } | null;
  note: {
    covered: string | null;
    progress: string | null;
    followUp: string | null;
    handover: string | null;
  } | null;
}

interface EntryState {
  present: boolean;
  covered: string;
  progress: string;
  followUp: string;
  handover: string;
}

const PROMPTS: {
  key: keyof Omit<EntryState, "present">;
  label: string;
  fieldLabel: string;
  span?: boolean;
}[] = [
  {
    key: "covered",
    label: "Covered",
    fieldLabel: "What was covered?",
  },
  {
    key: "progress",
    label: "Progress",
    fieldLabel: "Student's progress/understanding",
  },
  {
    key: "followUp",
    label: "Follow-up",
    fieldLabel: "Areas needing follow-up",
  },
  {
    key: "handover",
    label: "Handover",
    fieldLabel: "Handover notes",
    span: true,
  },
];

export function SessionLogForm({
  sessionId,
  students,
}: {
  sessionId: string;
  students: LogFormStudent[];
}) {
  const router = useRouter();
  const [entries, setEntries] = useState<Record<string, EntryState>>(() =>
    Object.fromEntries(
      students.map((student) => [
        student.enrolmentId,
        {
          present: student.attendance?.status === "PRESENT",
          covered: student.note?.covered ?? "",
          progress: student.note?.progress ?? "",
          followUp: student.note?.followUp ?? "",
          handover: student.note?.handover ?? "",
        },
      ]),
    ),
  );
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [success, setSuccess] = useState<string | null>(null);

  function updateEntry(enrolmentId: string, patch: Partial<EntryState>) {
    setEntries((current) => {
      const existing = current[enrolmentId] ?? {
        present: false,
        covered: "",
        progress: "",
        followUp: "",
        handover: "",
      };
      return { ...current, [enrolmentId]: { ...existing, ...patch } };
    });
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError(null);
    setFieldErrors({});
    setSuccess(null);
    try {
      const payload = {
        sessionId,
        entries: students.map((student) => {
          const entry = entries[student.enrolmentId];
          return {
            studentEnrolmentId: student.enrolmentId,
            present: student.attendance?.isAdminOverride ? false : (entry?.present ?? false),
            covered: entry?.covered ?? "",
            progress: entry?.progress ?? "",
            followUp: entry?.followUp ?? "",
            handover: entry?.handover ?? "",
          };
        }),
      };

      const result = await saveTutorSessionLogAction(payload);
      if (result.error) {
        setError(result.error);
        setFieldErrors(result.fieldErrors ?? {});
        return;
      }
      setSuccess(result.successMessage ?? "Session log saved.");
      router.refresh();
    } catch {
      setError("Unable to save the session log right now. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} noValidate className="space-y-4">
      <FormError message={error ?? undefined} />
      <FormSuccess message={success ?? undefined} />
      <FieldError id="session-log-error" message={fieldErrors.entries} />

      <p className="page-help">
        All note prompts are optional. You can save attendance without completing notes; the log
        stays marked as notes required and can be reopened later.
      </p>

      <div className="stack">
        {students.map((student) => {
          const entry = entries[student.enrolmentId] ?? {
            present: false,
            covered: "",
            progress: "",
            followUp: "",
            handover: "",
          };
          const isOverride = Boolean(student.attendance?.isAdminOverride);
          return (
            <article key={student.enrolmentId} className="card space-y-3">
              <div className="student-head">
                <div>
                  <strong className="text-base font-bold text-shine-charcoal">{student.name}</strong>
                  <p className="page-help">{student.grade}</p>
                </div>
                <label htmlFor={`present-${student.enrolmentId}`} className="check">
                  <input
                    id={`present-${student.enrolmentId}`}
                    type="checkbox"
                    checked={isOverride ? false : entry.present}
                    disabled={busy || isOverride}
                    onChange={(event) =>
                      updateEntry(student.enrolmentId, { present: event.target.checked })
                    }
                    aria-label={`${student.name}: present`}
                    className="disabled:cursor-not-allowed"
                  />
                  Present
                </label>
              </div>

              {isOverride ? (
                <p className="page-help">
                  Admin marked this student absent (override). Attendance cannot be changed. You can
                  still add or update notes.
                </p>
              ) : null}

              <div className="notes">
                {PROMPTS.map((prompt) => (
                  <div key={prompt.key} className={prompt.span ? "span" : undefined}>
                    <label
                      htmlFor={`${prompt.key}-${student.enrolmentId}`}
                      className={labelClass}
                    >
                      {prompt.label}{" "}
                      <span className="font-normal text-shine-charcoal/50">(optional)</span>
                    </label>
                    <textarea
                      id={`${prompt.key}-${student.enrolmentId}`}
                      rows={3}
                      value={entry[prompt.key]}
                      disabled={busy}
                      onChange={(event) =>
                        updateEntry(student.enrolmentId, { [prompt.key]: event.target.value })
                      }
                      aria-label={`${student.name}: ${prompt.fieldLabel}`}
                      className={inputClass}
                    />
                  </div>
                ))}
              </div>
            </article>
          );
        })}

        <button type="submit" disabled={busy} className={primaryButtonClass}>
          {busy ? "Saving session log…" : "Save session log"}
        </button>
      </div>
    </form>
  );
}
