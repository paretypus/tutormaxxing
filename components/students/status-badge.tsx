import { STUDENT_STATUS_LABELS, type StudentStatus } from "@/src/modules/students/domain/profile";

const STATUS_STYLES: Record<StudentStatus, string> = {
  TRIAL: "chip",
  ACTIVE: "chip chip-sky",
  DISCONTINUED: "chip",
};

export function StudentStatusBadge({ status }: { status: StudentStatus }) {
  return <span className={STATUS_STYLES[status]}>{STUDENT_STATUS_LABELS[status]}</span>;
}
