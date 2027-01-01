import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { cardClass } from "@/components/forms/styles";
import { StudentStatusBadge } from "@/components/students/status-badge";
import { listAcademicYears, listClasses } from "@/src/modules/academic-years";
import { getAdminStudentOperationalSummary } from "@/src/modules/attendance";
import { ENGLISH_LEVEL_LABELS, getStudent } from "@/src/modules/students";
import { requireRoleForPage } from "@/src/shared/auth/page-guards";
import { isAppError } from "@/src/shared/errors/app-error";
import { ROUTES } from "@/src/shared/navigation/routes";
import { formatIsoDate, formatTimeRange } from "@/src/shared/time/calendar";
import { formatBusinessDate } from "@/src/shared/time/format";
import {
  AddEnrolmentForm,
  ChangeEnrolmentClassForm,
  DiscontinueEnrolmentForm,
} from "./enrolment-forms";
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

  const [years, recentSessions] = await Promise.all([
    listAcademicYears(actor),
    getAdminStudentOperationalSummary(actor, student.id),
  ]);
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
        <h1 className="page-title mt-2">{student.name}</h1>
        <p className="mt-1 page-help">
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
          <p className="mt-1 page-help">
            Status is year-specific. New enrolments start as Trial; Trial becomes Active after the
            configured number of confirmed attendances.
          </p>
        </div>

        {student.enrolments.length === 0 ? (
          <p className="page-help">Not enrolled in any academic year yet.</p>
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
                    {enrolment.className} · Enrolled {formatBusinessDate(enrolment.enrolledAt)}
                  </p>
                </div>
                <div className="flex flex-wrap items-end justify-end gap-2">
                  <StudentStatusBadge status={enrolment.status} />
                  {enrolment.status !== "DISCONTINUED" ? (
                    <>
                      <ChangeEnrolmentClassForm
                        studentProfileId={student.id}
                        enrolmentId={enrolment.id}
                        currentClassId={enrolment.classId}
                        currentClassName={enrolment.className}
                        classes={classesByYear[enrolment.academicYearId] ?? []}
                      />
                      <DiscontinueEnrolmentForm
                        studentProfileId={student.id}
                        enrolmentId={enrolment.id}
                        academicYearName={enrolment.academicYearName}
                      />
                    </>
                  ) : null}
                </div>
              </li>
            ))}
          </ul>
        )}

        <AddEnrolmentForm
          studentProfileId={student.id}
          availableYears={availableYears.map((year) => ({
            id: year.id,
            name: year.name,
            classes: classesByYear[year.id] ?? [],
          }))}
        />
      </div>

      <div className={`space-y-4 ${cardClass}`}>
        <div>
          <h2 className="text-lg font-semibold text-shine-charcoal">Recent sessions</h2>
          <p className="mt-1 page-help">Latest pairings and attendance for this student.</p>
        </div>
        {recentSessions.length === 0 ? (
          <p className="page-help">No pairings recorded yet.</p>
        ) : (
          <ul className="row-list">
            {recentSessions.map((session) => (
              <li key={`${session.sessionId}-${session.pairingStatus}`}>
                <Link href={`/admin/sessions/${session.sessionId}`} className="session-row">
                  <div>
                    <strong>
                      {formatIsoDate(session.date)} ·{" "}
                      {formatTimeRange(session.startTime, session.endTime)}
                    </strong>
                    <span>
                      {session.academicYearName} · {session.className}
                      {session.tutorName ? ` · ${session.tutorName}` : ""}
                      {session.attendanceStatus
                        ? ` · ${session.attendanceStatus === "PRESENT" ? "Present" : "Absent"}`
                        : " · Attendance not recorded"}
                    </span>
                  </div>
                  <span className="mark">
                    {session.pairingStatus === "CONFIRMED" ? "Confirmed" : "Draft"}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </div>
    </section>
  );
}
