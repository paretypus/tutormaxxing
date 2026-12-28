"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import {
  addAdminSessionNoteAction,
  overrideAttendanceAbsentAction,
} from "@/app/(admin)/admin/attendance/actions";
import { FormError, FormSuccess } from "@/components/forms/feedback";
import {
  dangerButtonClass,
  inputClass,
  labelClass,
  primaryButtonClass,
} from "@/components/forms/styles";

export function AdminOverrideAbsentButton({
  sessionId,
  studentEnrolmentId,
  studentName,
}: {
  sessionId: string;
  studentEnrolmentId: string;
  studentName: string;
}) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleOverride() {
    if (
      !window.confirm(
        `Mark ${studentName} absent for this session? This admin override takes precedence over tutor attendance.`,
      )
    ) {
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const result = await overrideAttendanceAbsentAction({
        sessionId,
        studentEnrolmentId,
      });
      if (result.error) {
        setError(result.error);
        return;
      }
      router.refresh();
    } catch {
      setError("Unable to apply the override right now. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-1">
      <button
        type="button"
        disabled={busy}
        onClick={() => void handleOverride()}
        className={dangerButtonClass}
      >
        {busy ? "Applying override…" : "Mark absent (admin override)"}
      </button>
      {error ? (
        <p role="alert" className="text-xs text-red-700">
          {error}
        </p>
      ) : null}
    </div>
  );
}

export function AddAdminNoteForm({ sessionId }: { sessionId: string }) {
  const router = useRouter();
  const [content, setContent] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError(null);
    setSuccess(null);
    try {
      const result = await addAdminSessionNoteAction({ sessionId, content });
      if (result.error) {
        setError(result.error);
        return;
      }
      setContent("");
      setSuccess(result.successMessage ?? "Admin note added.");
      router.refresh();
    } catch {
      setError("Unable to add the admin note right now. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} noValidate className="space-y-3">
      <FormError message={error ?? undefined} />
      <FormSuccess message={success ?? undefined} />
      <div className="space-y-1.5">
        <label htmlFor="admin-session-note" className={labelClass}>
          Add admin note
        </label>
        <textarea
          id="admin-session-note"
          rows={3}
          value={content}
          onChange={(event) => setContent(event.target.value)}
          disabled={busy}
          className={`${inputClass} min-h-20`}
        />
      </div>
      <button type="submit" disabled={busy} className={primaryButtonClass}>
        {busy ? "Adding note…" : "Add admin note"}
      </button>
    </form>
  );
}
