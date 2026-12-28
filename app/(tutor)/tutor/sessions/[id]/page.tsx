import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { AttendanceStatusBadge } from "@/components/attendance/attendance-status-badge";
import { cardClass, primaryButtonClass, secondaryButtonClass } from "@/components/forms/styles";
import { SessionStatusBadge } from "@/components/sessions/status-badge";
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

  return (
    <section className="space-y-6">
      <div>
        <div className="flex flex-wrap items-center gap-4 text-sm font-medium">
          <Link href={ROUTES.tutorUpcomingSessions} className="text-shine-royal hover:underline">
            ← Upcoming sessions
          </Link>
          <Link href={ROUTES.tutorPastSessions} className="text-shine-royal hover:underline">
            Past sessions
          </Link>
        </div>
        <div className="mt-3 flex flex-wrap items-center gap-3">
          <h1 className="text-2xl font-bold tracking-tight text-shine-royal">
            {formatIsoDate(detail.session.date)}
          </h1>
          <SessionStatusBadge status={detail.session.status} />
        </div>
        <p className="mt-1 text-sm text-shine-charcoal/70">
          {formatTimeRange(detail.session.startTime, detail.session.endTime)} ·{" "}
          {detail.session.academicYearName}
        </p>
      </div>

      {detail.canEdit ? (
        <div className="flex flex-wrap gap-2">
          <Link href={`/tutor/sessions/${detail.session.id}/log`} className={primaryButtonClass}>
            {detail.students.some((student) => student.attendance)
              ? "Open log form"
              : "Log session"}
          </Link>
        </div>
      ) : (
        <p className={`${cardClass} text-sm text-shine-charcoal/70`}>
          This session is read-only (the academic year is not active or you are no longer an active
          tutor for it).
        </p>
      )}

      <div className="space-y-4">
        <h2 className="text-lg font-semibold text-shine-charcoal">Students</h2>
        {detail.students.length === 0 ? (
          <p className={`${cardClass} text-sm text-shine-charcoal/70`}>
            No students are assigned to you for this session.
          </p>
        ) : (
          <ul className="space-y-4">
            {detail.students.map((student) => (
              <li key={student.enrolmentId} className={`space-y-3 ${cardClass}`}>
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <p className="text-base font-semibold text-shine-charcoal">{student.name}</p>
                    <p className="text-xs text-shine-charcoal/60">{student.grade}</p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <AttendanceStatusBadge
                      status={student.attendance?.status ?? null}
                      override={student.attendance?.isAdminOverride}
                    />
                    {student.attendance ? (
                      <span className="text-xs text-shine-charcoal/60">
                        {student.attendance.isAdminOverride
                          ? "Admin override — tutor cannot change"
                          : "Recorded by tutor"}
                      </span>
                    ) : (
                      <span className="text-xs text-shine-charcoal/60">
                        Attendance not recorded
                      </span>
                    )}
                  </div>
                </div>

                <div className="space-y-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="text-sm font-semibold text-shine-charcoal">Session notes</h3>
                    {student.notesComplete ? (
                      <span className="rounded-full bg-emerald-100 px-2.5 py-1 text-xs font-medium text-emerald-800">
                        Notes complete
                      </span>
                    ) : (
                      <span className="rounded-full bg-amber-100 px-2.5 py-1 text-xs font-medium text-amber-900">
                        {student.attendance ? "Notes required" : "No log yet"}
                      </span>
                    )}
                  </div>
                  {student.note ? (
                    <dl className="grid gap-2 text-sm sm:grid-cols-2">
                      <div>
                        <dt className="text-xs text-shine-charcoal/60">What was covered?</dt>
                        <dd className="whitespace-pre-wrap text-shine-charcoal">
                          {student.note.covered ?? "—"}
                        </dd>
                      </div>
                      <div>
                        <dt className="text-xs text-shine-charcoal/60">
                          Student&apos;s progress/understanding
                        </dt>
                        <dd className="whitespace-pre-wrap text-shine-charcoal">
                          {student.note.progress ?? "—"}
                        </dd>
                      </div>
                      <div>
                        <dt className="text-xs text-shine-charcoal/60">Areas needing follow-up</dt>
                        <dd className="whitespace-pre-wrap text-shine-charcoal">
                          {student.note.followUp ?? "—"}
                        </dd>
                      </div>
                      <div>
                        <dt className="text-xs text-shine-charcoal/60">Handover notes</dt>
                        <dd className="whitespace-pre-wrap text-shine-charcoal">
                          {student.note.handover ?? "—"}
                        </dd>
                      </div>
                    </dl>
                  ) : (
                    <p className="text-sm text-shine-charcoal/70">
                      No notes have been saved for this student yet.
                    </p>
                  )}
                </div>

                <details className="rounded-xl border border-shine-sky bg-shine-mist/40 p-3">
                  <summary className="cursor-pointer text-sm font-medium text-shine-royal">
                    Previous logs for {student.name} ({student.previousLogs.length})
                  </summary>
                  {student.previousLogs.length === 0 ? (
                    <p className="mt-2 text-sm text-shine-charcoal/70">No previous logs.</p>
                  ) : (
                    <ul className="mt-3 space-y-3">
                      {student.previousLogs.map((log, index) => (
                        <li
                          key={`${log.sessionId}-${index}`}
                          className="rounded-lg border border-shine-sky bg-white p-3 text-sm"
                        >
                          <p className="font-medium text-shine-charcoal">
                            {formatIsoDate(log.date)} ·{" "}
                            {formatTimeRange(log.startTime, log.endTime)} · {log.tutorName}
                          </p>
                          <dl className="mt-2 grid gap-1.5 sm:grid-cols-2">
                            {log.covered ? (
                              <div>
                                <dt className="text-xs text-shine-charcoal/60">
                                  What was covered?
                                </dt>
                                <dd className="whitespace-pre-wrap">{log.covered}</dd>
                              </div>
                            ) : null}
                            {log.progress ? (
                              <div>
                                <dt className="text-xs text-shine-charcoal/60">
                                  Progress/understanding
                                </dt>
                                <dd className="whitespace-pre-wrap">{log.progress}</dd>
                              </div>
                            ) : null}
                            {log.followUp ? (
                              <div>
                                <dt className="text-xs text-shine-charcoal/60">Follow-up</dt>
                                <dd className="whitespace-pre-wrap">{log.followUp}</dd>
                              </div>
                            ) : null}
                            {log.handover ? (
                              <div>
                                <dt className="text-xs text-shine-charcoal/60">Handover</dt>
                                <dd className="whitespace-pre-wrap">{log.handover}</dd>
                              </div>
                            ) : null}
                          </dl>
                        </li>
                      ))}
                    </ul>
                  )}
                </details>
              </li>
            ))}
          </ul>
        )}
        <p className="text-xs text-shine-charcoal/60">
          Session notes are private to tutors and SHINE admins. Students never see tutor notes.
        </p>
      </div>

      <Link href={`/tutor/sessions/${detail.session.id}`} className={secondaryButtonClass}>
        Refresh session
      </Link>
    </section>
  );
}
