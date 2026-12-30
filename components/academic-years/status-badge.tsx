import {
  ACADEMIC_YEAR_STATUS_LABELS,
  type AcademicYearStatus,
} from "@/src/modules/academic-years/domain/status";

const STATUS_STYLES: Record<AcademicYearStatus, string> = {
  DRAFT: "chip",
  ACTIVE: "chip chip-sky",
  ARCHIVED: "chip",
};

export function AcademicYearStatusBadge({ status }: { status: AcademicYearStatus }) {
  return <span className={STATUS_STYLES[status]}>{ACADEMIC_YEAR_STATUS_LABELS[status]}</span>;
}
