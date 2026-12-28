import { STUDENT_STATUS_LABELS, type StudentStatus } from "@/src/modules/students/domain/profile";

const STATUS_STYLES: Record<StudentStatus, string> = {
  TRIAL: "bg-amber-100 text-amber-900",
  ACTIVE: "bg-emerald-100 text-emerald-800",
  DISCONTINUED: "bg-shine-charcoal/10 text-shine-charcoal/70",
};

export function StudentStatusBadge({ status }: { status: StudentStatus }) {
  return (
    <span
      className={`inline-flex rounded-full px-2.5 py-1 text-xs font-medium ${STATUS_STYLES[status]}`}
    >
      {STUDENT_STATUS_LABELS[status]}
    </span>
  );
}
