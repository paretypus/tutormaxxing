import { SESSION_STATUS_LABELS, type SessionStatus } from "@/src/modules/sessions/domain/status";

const STATUS_STYLES: Record<SessionStatus, string> = {
  PLANNED: "bg-shine-sky text-shine-royal",
  OPEN: "bg-blue-100 text-blue-900",
  COMPLETED: "bg-emerald-100 text-emerald-800",
  CANCELLED: "bg-red-100 text-red-800",
};

export function SessionStatusBadge({ status }: { status: SessionStatus }) {
  return (
    <span
      className={`inline-flex rounded-full px-2.5 py-1 text-xs font-medium ${STATUS_STYLES[status]}`}
    >
      {SESSION_STATUS_LABELS[status]}
    </span>
  );
}
