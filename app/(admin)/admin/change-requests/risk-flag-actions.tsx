"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { updateRiskFlagStatusAction } from "@/app/(admin)/admin/change-requests/actions";
import { secondaryButtonClass } from "@/components/forms/styles";

export function RiskFlagActions({
  flagId,
  status,
}: {
  flagId: string;
  status: "OPEN" | "REVIEWED" | "RESOLVED";
}) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function update(next: "REVIEWED" | "RESOLVED") {
    setBusy(true);
    setError(null);
    try {
      const result = await updateRiskFlagStatusAction({ flagId, status: next });
      if (result.error) {
        setError(result.error);
        return;
      }
      router.refresh();
    } catch {
      setError("Unable to update the flag right now.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="flex flex-wrap items-center gap-2">
      {status === "OPEN" ? (
        <button
          type="button"
          disabled={busy}
          onClick={() => void update("REVIEWED")}
          className={secondaryButtonClass}
        >
          Mark reviewed
        </button>
      ) : null}
      {status !== "RESOLVED" ? (
        <button
          type="button"
          disabled={busy}
          onClick={() => void update("RESOLVED")}
          className={secondaryButtonClass}
        >
          Mark resolved
        </button>
      ) : null}
      {error ? (
        <p role="alert" className="text-xs text-red-700">
          {error}
        </p>
      ) : null}
    </div>
  );
}
