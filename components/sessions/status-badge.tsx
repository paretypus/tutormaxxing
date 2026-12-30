import { SESSION_STATUS_LABELS, type SessionStatus } from "@/src/modules/sessions/domain/status";

const STATUS_STYLES: Record<SessionStatus, string> = {
  PLANNED: "chip chip-sky",
  OPEN: "chip chip-sky",
  COMPLETED: "chip",
  CANCELLED: "chip",
};

export function SessionStatusBadge({ status }: { status: SessionStatus }) {
  return <span className={STATUS_STYLES[status]}>{SESSION_STATUS_LABELS[status]}</span>;
}
