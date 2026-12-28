import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { cardClass, secondaryButtonClass } from "@/components/forms/styles";
import { getTutorSessionDetail } from "@/src/modules/attendance";
import { requireRoleForPage } from "@/src/shared/auth/page-guards";
import { isAppError } from "@/src/shared/errors/app-error";
import { formatIsoDate, formatTimeRange } from "@/src/shared/time/calendar";
import { SessionLogForm } from "./log-session-form";

export const metadata: Metadata = {
  title: "Log session",
};

export default async function TutorLogSessionPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const actor = await requireRoleForPage("TUTOR");

  let detail;
  try {
    detail = await getTutorSessionDetail(actor, id);
  } catch (error) {
    if (isAppError(error)) {
      notFound();
    }
    throw error;
  }

  return (
    <section className="mx-auto max-w-2xl space-y-6">
      <div>
        <Link
          href={`/tutor/sessions/${id}`}
          className="text-sm font-medium text-shine-royal hover:underline"
        >
          ← Back to session
        </Link>
        <h1 className="mt-2 text-2xl font-bold tracking-tight text-shine-royal">Log session</h1>
        <p className="mt-1 text-sm text-shine-charcoal/70">
          {formatIsoDate(detail.session.date)} ·{" "}
          {formatTimeRange(detail.session.startTime, detail.session.endTime)} ·{" "}
          {detail.session.academicYearName}
        </p>
      </div>

      {!detail.canEdit ? (
        <div className={`space-y-2 ${cardClass}`}>
          <p className="text-sm text-shine-charcoal/70">
            This session is read-only. Historical academic years cannot be edited, or you are no
            longer an active tutor for this year.
          </p>
          <Link href={`/tutor/sessions/${id}`} className={secondaryButtonClass}>
            View session
          </Link>
        </div>
      ) : (
        <SessionLogForm
          sessionId={id}
          students={detail.students.map((student) => ({
            enrolmentId: student.enrolmentId,
            name: student.name,
            grade: student.grade,
            attendance: student.attendance
              ? {
                  status: student.attendance.status,
                  source: student.attendance.source,
                  isAdminOverride: student.attendance.isAdminOverride,
                }
              : null,
            note: student.note
              ? {
                  covered: student.note.covered,
                  progress: student.note.progress,
                  followUp: student.note.followUp,
                  handover: student.note.handover,
                }
              : null,
          }))}
        />
      )}
    </section>
  );
}
