import {
  ATTENDANCE_STATUS_LABELS,
  type AttendanceStatus,
} from "@/src/modules/attendance/domain/attendance";

export function AttendanceStatusBadge({
  status,
  override = false,
}: {
  status: AttendanceStatus | null;
  override?: boolean;
}) {
  if (!status) {
    return (
      <span className="inline-flex rounded-full bg-shine-charcoal/10 px-2.5 py-1 text-xs font-medium text-shine-charcoal/70">
        Not recorded
      </span>
    );
  }

  const styles =
    status === "PRESENT" ? "bg-emerald-100 text-emerald-800" : "bg-red-100 text-red-800";

  return (
    <span className={`inline-flex rounded-full px-2.5 py-1 text-xs font-medium ${styles}`}>
      {ATTENDANCE_STATUS_LABELS[status]}
      {override ? " (admin override)" : ""}
    </span>
  );
}
