import type { Metadata } from "next";
import Link from "next/link";
import { AdminFilterForm } from "@/components/forms/admin-filter-form";
import { cardClass, inputClass, labelClass, primaryButtonClass } from "@/components/forms/styles";
import { StudentStatusBadge } from "@/components/students/status-badge";
import { listAcademicYears } from "@/src/modules/academic-years";
import {
  ENGLISH_LEVEL_LABELS,
  ENGLISH_LEVELS,
  listStudents,
  parseStudentFilters,
  STUDENT_STATUSES,
  STUDENT_STATUS_LABELS,
} from "@/src/modules/students";
import { requireRoleForPage } from "@/src/shared/auth/page-guards";
import { ROUTES } from "@/src/shared/navigation/routes";

export const metadata: Metadata = {
  title: "Students",
};

export default async function AdminStudentsPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const params = await searchParams;
  const actor = await requireRoleForPage("ADMIN");
  const filters = parseStudentFilters(params);
  const activeFilterCount = [
    filters.search,
    filters.academicYearId,
    filters.grade,
    filters.englishLevel,
    filters.status,
  ].filter(Boolean).length;
  const [students, years] = await Promise.all([
    listStudents(actor, params),
    listAcademicYears(actor),
  ]);

  return (
    <section className="space-y-6">
      <div className="admin-list-tools admin-list-tools-pair">
        <div className="admin-page-head flex flex-wrap items-start justify-between gap-3">
          <div>
            <h1 className="page-title">Students</h1>
            <p className="mt-1 page-help">
              Student profiles, year-specific enrolments and statuses.
            </p>
          </div>
          <Link
            href={ROUTES.adminStudentsNew}
            className={`${primaryButtonClass} admin-create-action`}
          >
            Create student
          </Link>
        </div>

        <AdminFilterForm
          desktopClassName={`grid gap-3 sm:grid-cols-2 lg:grid-cols-3 ${cardClass}`}
          activeCount={activeFilterCount}
        >
          <div className="space-y-1.5">
            <label htmlFor="student-filter-search" className={labelClass}>
              Search
            </label>
            <input
              id="student-filter-search"
              name="search"
              type="search"
              placeholder="Name, school, phone or login email"
              defaultValue={filters.search ?? ""}
              className={inputClass}
            />
          </div>
          <div className="space-y-1.5">
            <label htmlFor="student-filter-year" className={labelClass}>
              Academic year
            </label>
            <select
              id="student-filter-year"
              name="academicYearId"
              defaultValue={filters.academicYearId ?? ""}
              className={inputClass}
            >
              <option value="">All years</option>
              {years.map((year) => (
                <option key={year.id} value={year.id}>
                  {year.name}
                </option>
              ))}
            </select>
          </div>
          <div className="space-y-1.5">
            <label htmlFor="student-filter-grade" className={labelClass}>
              Grade
            </label>
            <input
              id="student-filter-grade"
              name="grade"
              type="text"
              placeholder="e.g. Form 2"
              defaultValue={filters.grade ?? ""}
              className={inputClass}
            />
          </div>
          <div className="space-y-1.5">
            <label htmlFor="student-filter-english" className={labelClass}>
              English level
            </label>
            <select
              id="student-filter-english"
              name="englishLevel"
              defaultValue={filters.englishLevel ?? ""}
              className={inputClass}
            >
              <option value="">All levels</option>
              {ENGLISH_LEVELS.map((level) => (
                <option key={level} value={level}>
                  {ENGLISH_LEVEL_LABELS[level]}
                </option>
              ))}
            </select>
          </div>
          <div className="space-y-1.5">
            <label htmlFor="student-filter-status" className={labelClass}>
              Status
            </label>
            <select
              id="student-filter-status"
              name="status"
              defaultValue={filters.status ?? ""}
              className={inputClass}
            >
              <option value="">All statuses</option>
              {STUDENT_STATUSES.map((status) => (
                <option key={status} value={status}>
                  {STUDENT_STATUS_LABELS[status]}
                </option>
              ))}
            </select>
          </div>
          <div className="flex items-end gap-2">
            <button type="submit" className={primaryButtonClass}>
              Apply filters
            </button>
            <Link
              href={ROUTES.adminStudents}
              className="px-2 py-2.5 text-sm font-medium text-shine-royal hover:underline"
            >
              Reset
            </Link>
          </div>
        </AdminFilterForm>
      </div>

      {students.length === 0 ? (
        <p className={`${cardClass} page-help`}>No students match the current filters.</p>
      ) : (
        <ul className="grid gap-4 md:grid-cols-2">
          {students.map((student) => (
            <li key={student.id} className={cardClass}>
              <div className="flex flex-wrap items-start justify-between gap-2">
                <Link
                  href={`/admin/students/${student.id}`}
                  className="text-base font-semibold text-shine-royal hover:underline"
                >
                  {student.name}
                </Link>
                <span className="text-xs text-shine-charcoal/60">{student.grade}</span>
              </div>
              <p className="mt-1 page-help">{student.school}</p>
              <p className="mt-1 text-xs text-shine-charcoal/60">
                {ENGLISH_LEVEL_LABELS[student.englishLevel]}
                {student.loginEmail ? ` · ${student.loginEmail}` : " · No login account"}
              </p>
              <div className="mt-3 flex flex-wrap items-center gap-1.5">
                {student.enrolments.length === 0 ? (
                  <span className="text-xs text-shine-charcoal/60">
                    Not enrolled in an academic year
                  </span>
                ) : (
                  student.enrolments.map((enrolment) => (
                    <span
                      key={enrolment.id}
                      className="inline-flex items-center gap-1 rounded-full bg-shine-sky px-2.5 py-1 text-xs font-medium text-shine-royal"
                    >
                      {enrolment.academicYearName}
                      <StudentStatusBadge status={enrolment.status} />
                    </span>
                  ))
                )}
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
