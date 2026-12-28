import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { cardClass } from "@/components/forms/styles";
import { StudentStatusBadge } from "@/components/students/status-badge";
import { listAcademicYears } from "@/src/modules/academic-years";
import { ENGLISH_LEVEL_LABELS, getStudent } from "@/src/modules/students";
import { requireRoleForPage } from "@/src/shared/auth/page-guards";
import { isAppError } from "@/src/shared/errors/app-error";
import { ROUTES } from "@/src/shared/navigation/routes";
import { formatBusinessDate } from "@/src/shared/time/format";
import { AddEnrolmentForm, DiscontinueEnrolmentForm } from "./enrolment-forms";
import { UpdateStudentForm } from "./update-student-form";

export const metadata: Metadata = {
  title: "Student",
};

export default async function AdminStudentDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const actor = await requireRoleForPage("ADMIN");

  let student;
  try {
    student = await getStudent(actor, id);
  } catch (error) {
    if (isAppError(error) && error.status === 404) {
      notFound();
    }
    throw error;
  }

  const years = await listAcademicYears(actor);
  const availableYears = years.filter(
    (year) => !student.enrolments.some((enrolment) => enrolment.academicYearId === year.id),
  );

  return (
    <section className="space-y-6">
      <div>
        <Link
          href={ROUTES.adminStudents}
          className="text-sm font-medium text-shine-royal hover:underline"
        >
          ← Students
        </Link>
        <h1 className="mt-2 text-2xl font-bold tracking-tight text-shine-royal">{student.name}</h1>
        <p className="mt-1 text-sm text-shine-charcoal/70">
          {student.grade} · {student.school} · {ENGLISH_LEVEL_LABELS[student.englishLevel]}
        </p>
        <p className="mt-1 text-xs text-shine-charcoal/60">
          {student.loginEmail
            ? `Student login: ${student.loginEmail}`
            : "No login account linked. This student cannot sign in."}
        </p>
      </div>

      <UpdateStudentForm student={student} />

      <div className={`space-y-4 ${cardClass}`}>
        <div>
          <h2 className="text-lg font-semibold text-shine-charcoal">Academic year enrolments</h2>
          <p className="mt-1 text-sm text-shine-charcoal/70">
            Status is year-specific. New enrolments start as Trial; Trial becomes Active after the
            configured number of confirmed attendances.
          </p>
        </div>

        {student.enrolments.length === 0 ? (
          <p className="text-sm text-shine-charcoal/70">Not enrolled in any academic year yet.</p>
        ) : (
          <ul className="divide-y divide-shine-sky">
            {student.enrolments.map((enrolment) => (
              <li
                key={enrolment.id}
                className="flex flex-wrap items-center justify-between gap-3 py-3"
              >
                <div>
                  <Link
                    href={`/admin/academic-years/${enrolment.academicYearId}`}
                    className="text-sm font-medium text-shine-royal hover:underline"
                  >
                    {enrolment.academicYearName}
                  </Link>
                  <p className="text-xs text-shine-charcoal/60">
                    Enrolled {formatBusinessDate(enrolment.enrolledAt)}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <StudentStatusBadge status={enrolment.status} />
                  {enrolment.status !== "DISCONTINUED" ? (
                    <DiscontinueEnrolmentForm
                      studentProfileId={student.id}
                      enrolmentId={enrolment.id}
                      academicYearName={enrolment.academicYearName}
                    />
                  ) : null}
                </div>
              </li>
            ))}
          </ul>
        )}

        <AddEnrolmentForm
          studentProfileId={student.id}
          availableYears={availableYears.map((year) => ({ id: year.id, name: year.name }))}
        />
      </div>

      <div className="rounded-2xl border border-shine-sky bg-white p-5 text-sm text-shine-charcoal/70 shadow-sm">
        Attendance progress, notes and pairing history will appear here in later milestones.
      </div>
    </section>
  );
}
