"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { reviewChangeRequestAction } from "@/app/(admin)/admin/change-requests/actions";
import {
  dangerButtonClass,
  inputClass,
  labelClass,
  primaryButtonClass,
} from "@/components/forms/styles";

export function ReviewChangeRequestForm({ requestId }: { requestId: string }) {
  const router = useRouter();
  const [adminNote, setAdminNote] = useState("");
  const [busy, setBusy] = useState<"APPROVE" | "REJECT" | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function review(decision: "APPROVE" | "REJECT") {
    const confirmation =
      decision === "APPROVE"
        ? "Approve this request and apply any official schedule or availability change?"
        : "Reject this request? The official schedule or availability will remain unchanged.";
    if (!window.confirm(confirmation)) {
      return;
    }
    setBusy(decision);
    setError(null);
    try {
      const result = await reviewChangeRequestAction({ requestId, decision, adminNote });
      if (result.error) {
        setError(result.error);
        return;
      }
      router.refresh();
    } catch {
      setError("Unable to review the request right now. Please try again.");
    } finally {
      setBusy(null);
    }
  }

  return (
    <div className="space-y-2">
      <div className="space-y-1.5">
        <label htmlFor={`admin-note-${requestId}`} className={labelClass}>
          Admin note (optional)
        </label>
        <textarea
          id={`admin-note-${requestId}`}
          rows={2}
          value={adminNote}
          onChange={(event) => setAdminNote(event.target.value)}
          disabled={busy !== null}
          className={`${inputClass} min-h-16`}
        />
      </div>
      {error ? (
        <p role="alert" className="text-sm text-red-700">
          {error}
        </p>
      ) : null}
      <div className="btn-row flex flex-wrap gap-2">
        <button
          type="button"
          disabled={busy !== null}
          onClick={() => void review("APPROVE")}
          className={primaryButtonClass}
        >
          {busy === "APPROVE" ? "Approving…" : "Approve request"}
        </button>
        <button
          type="button"
          disabled={busy !== null}
          onClick={() => void review("REJECT")}
          className={dangerButtonClass}
        >
          {busy === "REJECT" ? "Rejecting…" : "Reject request"}
        </button>
      </div>
    </div>
  );
}
