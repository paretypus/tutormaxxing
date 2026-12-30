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
    return <span className="mark">Not recorded</span>;
  }

  return (
    <span className="mark">
      {ATTENDANCE_STATUS_LABELS[status]}
      {override ? " (admin override)" : ""}
    </span>
  );
}
