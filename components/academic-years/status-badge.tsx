import {
  ACADEMIC_YEAR_STATUS_LABELS,
  type AcademicYearStatus,
} from "@/src/modules/academic-years/domain/status";

const STATUS_STYLES: Record<AcademicYearStatus, string> = {
  DRAFT: "bg-shine-charcoal/10 text-shine-charcoal",
  ACTIVE: "bg-emerald-100 text-emerald-800",
  ARCHIVED: "bg-amber-100 text-amber-900",
};

export function AcademicYearStatusBadge({ status }: { status: AcademicYearStatus }) {
  return (
    <span
      className={`inline-flex rounded-full px-2.5 py-1 text-xs font-medium ${STATUS_STYLES[status]}`}
    >
      {ACADEMIC_YEAR_STATUS_LABELS[status]}
    </span>
  );
}
