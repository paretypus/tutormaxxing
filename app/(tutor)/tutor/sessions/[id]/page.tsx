import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { AttendanceStatusBadge } from "@/components/attendance/attendance-status-badge";
import { cardClass, secondaryButtonClass } from "@/components/forms/styles";
import { SESSION_STATUS_LABELS } from "@/src/modules/sessions/domain/status";
import { getTutorSessionDetail } from "@/src/modules/attendance";
import { requireRoleForPage } from "@/src/shared/auth/page-guards";
import { isAppError } from "@/src/shared/errors/app-error";
import { ROUTES } from "@/src/shared/navigation/routes";
import { formatIsoDate, formatTimeRange } from "@/src/shared/time/calendar";

export const metadata: Metadata = {
  title: "Session",
};

export default async function TutorSessionDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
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

  const hasLog = detail.students.some((student) => student.attendance);

  return (
    <section className="space-y-4">
      <div>
        <div className="flex flex-wrap items-center gap-4 text-sm font-medium">
          <Link href={ROUTES.tutorUpcomingSessions} className="text-shine-royal hover:underline">
            ← Upcoming sessions
          </Link>
          <Link href={ROUTES.tutorPastSessions} className="text-shine-royal hover:underline">
            Past sessions
          </Link>
        </div>
        <h1 className="page-title mt-3">{formatIsoDate(detail.session.date)}</h1>
        <p className="page-help">
          {formatTimeRange(detail.session.startTime, detail.session.endTime)} ·{" "}
          {detail.session.academicYearName} · {SESSION_STATUS_LABELS[detail.session.status]}
        </p>
      </div>

      {detail.canEdit ? (
        <div className="feature">
          <p className="board-when">
            {formatIsoDate(detail.session.date)}
            <br />
            {formatTimeRange(detail.session.startTime, detail.session.endTime)}
          </p>
          <p>
            {detail.students.length === 0
              ? "No students assigned yet."
              : `${detail.students.length} ${
                  detail.students.length === 1 ? "student" : "students"
                }: ${detail.students.map((student) => student.name).join(", ")}`}
          </p>
          <Link href={`/tutor/sessions/${detail.session.id}/log`} className="btn">
            {hasLog ? "Open log form" : "Log session"}
          </Link>
        </div>
      ) : (
        <p className={`${cardClass} page-help`}>
          This session is read-only (the academic year is not active or you are no longer an active
          tutor for it).
        </p>
      )}

      <div>
        <p className="list-head">Students</p>
        {detail.students.length === 0 ? (
          <p className={`${cardClass} page-help mt-3`}>
            No students are assigned to you for this session.
          </p>
        ) : (
          <div className="stack">
            {detail.students.map((student) => (
              <article key={student.enrolmentId} className="card space-y-3">
                <div className="student-head">
                  <div>
                    <strong className="text-base font-bold text-shine-charcoal">
                      {student.name}
                    </strong>
                    <p className="page-help">{student.grade}</p>
                  </div>
                  <AttendanceStatusBadge
                    status={student.attendance?.status ?? null}
                    override={student.attendance?.isAdminOverride}
                  />
                </div>
                <p className="page-help">
                  {student.attendance
                    ? student.attendance.isAdminOverride
                      ? "Admin override — tutor cannot change"
                      : "Recorded by tutor"
                    : "Attendance not recorded"}
                </p>

                <div className="student-head">
                  <strong className="text-sm font-bold text-shine-charcoal">Session notes</strong>
                  <span className="mark">
                    {student.notesComplete
                      ? "Notes complete"
                      : student.attendance
                        ? "Notes required"
                        : "No log yet"}
                  </span>
                </div>
                {student.note ? (
                  <dl className="notes">
                    <div>
                      <dt className="field-label">Covered</dt>
                      <dd className="whitespace-pre-wrap">{student.note.covered ?? "—"}</dd>
                    </div>
                    <div>
                      <dt className="field-label">Progress</dt>
                      <dd className="whitespace-pre-wrap">{student.note.progress ?? "—"}</dd>
                    </div>
                    <div>
                      <dt className="field-label">Follow-up</dt>
                      <dd className="whitespace-pre-wrap">{student.note.followUp ?? "—"}</dd>
                    </div>
                    <div className="span">
                      <dt className="field-label">Handover</dt>
                      <dd className="whitespace-pre-wrap">{student.note.handover ?? "—"}</dd>
                    </div>
                  </dl>
                ) : (
                  <p className="page-help">No notes have been saved for this student yet.</p>
                )}

                <details>
                  <summary className="cursor-pointer text-sm font-medium text-shine-royal">
                    Previous logs for {student.name} ({student.previousLogs.length})
                  </summary>
                  {student.previousLogs.length === 0 ? (
                    <p className="mt-2 page-help">No previous logs.</p>
                  ) : (
                    <div className="row-list">
                      {student.previousLogs.map((log, index) => (
                        <div key={`${log.sessionId}-${index}`} className="session-row">
                          <div>
                            <strong>
                              {formatIsoDate(log.date)} ·{" "}
                              {formatTimeRange(log.startTime, log.endTime)}
                            </strong>
                            <span>{log.tutorName}</span>
                            {log.covered ? <span>Covered: {log.covered}</span> : null}
                            {log.progress ? <span>Progress: {log.progress}</span> : null}
                            {log.followUp ? <span>Follow-up: {log.followUp}</span> : null}
                            {log.handover ? <span>Handover: {log.handover}</span> : null}
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </details>
              </article>
            ))}
          </div>
        )}
        <p className="page-help">
          Session notes are private to tutors and SHINE admins. Students never see tutor notes.
        </p>
      </div>

      <Link href={`/tutor/sessions/${detail.session.id}`} className={secondaryButtonClass}>
        Refresh session
      </Link>
    </section>
  );
}
