import type { Metadata } from "next";
import Link from "next/link";
import { AdminFilterForm } from "@/components/forms/admin-filter-form";
import { cardClass, inputClass, labelClass, primaryButtonClass } from "@/components/forms/styles";
import { listAcademicYears, listClasses } from "@/src/modules/academic-years";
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
import { ChangeEnrolmentClassForm } from "./[id]/enrolment-forms";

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
    filters.classId,
    filters.grade,
    filters.englishLevel,
    filters.status,
  ].filter(Boolean).length;
  const [students, years] = await Promise.all([
    listStudents(actor, params),
    listAcademicYears(actor),
  ]);
  const classYears = filters.academicYearId
    ? years.filter((year) => year.id === filters.academicYearId)
    : years;
  const classOptions = (
    await Promise.all(classYears.map((year) => listClasses(actor, year.id)))
  ).flat();
  const classesByYear = Object.fromEntries(
    await Promise.all(
      years.map(async (year) => [
        year.id,
        (await listClasses(actor, year.id)).map((academicClass) => ({
          id: academicClass.id,
          name: academicClass.name,
        })),
      ]),
    ),
  ) as Record<string, { id: string; name: string }[]>;

  return (
    <section className="space-y-4">
      <div className="admin-list-tools admin-list-tools-pair">
        <div className="admin-page-head flex flex-wrap items-start justify-between gap-3">
          <div>
            <h1 className="page-title">Students</h1>
            <p className="page-help">Student profiles, year-specific enrolments and statuses.</p>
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
            <label htmlFor="student-filter-class" className={labelClass}>
              Class
            </label>
            <select
              id="student-filter-class"
              name="classId"
              defaultValue={filters.classId ?? ""}
              className={inputClass}
            >
              <option value="">All classes</option>
              {classOptions.map((academicClass) => (
                <option key={academicClass.id} value={academicClass.id}>
                  {academicClass.name}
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
        <ul className="row-list">
          {students.map((student) => {
            const matchingEnrolments = student.enrolments.filter((enrolment) => {
              if (filters.academicYearId && enrolment.academicYearId !== filters.academicYearId) {
                return false;
              }
              if (filters.classId && enrolment.classId !== filters.classId) {
                return false;
              }
              if (filters.status && enrolment.status !== filters.status) {
                return false;
              }
              return true;
            });
            const enrolmentMeta =
              student.enrolments.length === 0
                ? "Not enrolled in an academic year"
                : student.enrolments
                    .map(
                      (enrolment) =>
                        `${enrolment.academicYearName} ${enrolment.className} ${STUDENT_STATUS_LABELS[enrolment.status]}`,
                    )
                    .join(", ");
            const movableEnrolments = matchingEnrolments.filter(
              (enrolment) => enrolment.status !== "DISCONTINUED",
            );
            const moveEnrolment =
              movableEnrolments.length === 1
                ? movableEnrolments[0]
                : filters.academicYearId
                  ? movableEnrolments.find(
                      (enrolment) => enrolment.academicYearId === filters.academicYearId,
                    )
                  : undefined;

            return (
              <li key={student.id}>
                <div className="session-row manage-row">
                  <div>
                    <Link
                      href={`/admin/students/${student.id}`}
                      className="font-bold text-shine-charcoal hover:underline"
                    >
                      {student.name}
                    </Link>
                    <span>
                      {student.grade}, {student.school},{" "}
                      {ENGLISH_LEVEL_LABELS[student.englishLevel]}
                      {student.phone ? `, ${student.phone}` : ""}
                      {", "}
                      {student.loginEmail ? `Login: ${student.loginEmail}` : "No login"}
                    </span>
                    <span>{enrolmentMeta}</span>
                    {moveEnrolment ? (
                      <ChangeEnrolmentClassForm
                        studentProfileId={student.id}
                        enrolmentId={moveEnrolment.id}
                        currentClassId={moveEnrolment.classId}
                        currentClassName={moveEnrolment.className}
                        classes={classesByYear[moveEnrolment.academicYearId] ?? []}
                        compact
                      />
                    ) : null}
                  </div>
                  <Link href={`/admin/students/${student.id}`} className="mark">
                    Open
                  </Link>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
