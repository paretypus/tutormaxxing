import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { AttendanceStatusBadge } from "@/components/attendance/attendance-status-badge";
import { SessionStatusBadge } from "@/components/sessions/status-badge";
import { listTerms } from "@/src/modules/academic-years";
import { getAdminSessionAttendanceDetail } from "@/src/modules/attendance";
import { getSessionChangeHistory } from "@/src/modules/change-requests";
import { getSession } from "@/src/modules/sessions";
import { requireRoleForPage } from "@/src/shared/auth/page-guards";
import { isAppError } from "@/src/shared/errors/app-error";
import { ROUTES } from "@/src/shared/navigation/routes";
import { formatIsoDate, formatTimeRange } from "@/src/shared/time/calendar";
import { formatBusinessDate } from "@/src/shared/time/format";
import {
  AddAdminNoteForm,
  AdminOverrideAbsentButton,
} from "../../attendance/session-attendance-actions";
import { UpdateSessionForm } from "./update-session-form";

export const metadata: Metadata = {
  title: "Session",
};

function snapshotLabel(data: unknown): string {
  if (data && typeof data === "object" && !Array.isArray(data)) {
    const record = data as Record<string, unknown>;
    if (
      typeof record.date === "string" &&
      typeof record.startTime === "string" &&
      typeof record.endTime === "string"
    ) {
      const status = typeof record.status === "string" ? ` (${record.status})` : "";
      return `${formatIsoDate(record.date)} · ${formatTimeRange(
        record.startTime,
        record.endTime,
      )}${status}`;
    }
  }
  return "—";
}

export default async function AdminSessionDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const actor = await requireRoleForPage("ADMIN");

  let session;
  try {
    session = await getSession(actor, id);
  } catch (error) {
    if (isAppError(error) && error.status === 404) {
      notFound();
    }
    throw error;
  }

  const [terms, attendanceDetail, changeHistory] = await Promise.all([
    listTerms(actor, session.academicYearId),
    getAdminSessionAttendanceDetail(actor, session.id),
    getSessionChangeHistory(actor, session.id),
  ]);

  return (
    <section className="space-y-6">
      <div>
        <div className="flex flex-wrap items-center gap-4">
          <Link
            href={ROUTES.adminSessions}
            className="text-sm font-medium text-shine-royal hover:underline"
          >
            ← Sessions
          </Link>
          <Link
            href={`/admin/sessions/${session.id}/pairings`}
            className="text-sm font-medium text-shine-royal hover:underline"
          >
            Manage pairings →
          </Link>
        </div>
        <div className="mt-2 flex flex-wrap items-center gap-3">
          <h1 className="text-2xl font-bold tracking-tight text-shine-royal">
            {formatIsoDate(session.date)}
          </h1>
          <SessionStatusBadge status={session.status} />
        </div>
        <dl className="mt-3 grid gap-2 text-sm text-shine-charcoal/80 sm:grid-cols-2 lg:grid-cols-4">
          <div>
            <dt className="text-xs text-shine-charcoal/60">Time</dt>
            <dd>{formatTimeRange(session.startTime, session.endTime)}</dd>
          </div>
          <div>
            <dt className="text-xs text-shine-charcoal/60">Capacity</dt>
            <dd>{session.capacity} students</dd>
          </div>
          <div>
            <dt className="text-xs text-shine-charcoal/60">Academic year</dt>
            <dd>
              <Link
                href={`/admin/academic-years/${session.academicYearId}`}
                className="font-medium text-shine-royal hover:underline"
              >
                {session.academicYearName}
              </Link>
            </dd>
          </div>
          <div>
            <dt className="text-xs text-shine-charcoal/60">Term</dt>
            <dd>{session.termName ?? "No term"}</dd>
          </div>
        </dl>
      </div>

      <UpdateSessionForm
        session={{
          id: session.id,
          termId: session.termId,
          date: session.date,
          startTime: session.startTime,
          endTime: session.endTime,
          capacity: session.capacity,
          status: session.status,
        }}
        terms={terms.map((term) => ({ id: term.id, name: term.name }))}
      />

      <div className="space-y-4 rounded-2xl border border-shine-sky bg-white p-5 shadow-sm">
        <div>
          <h2 className="text-lg font-semibold text-shine-charcoal">Attendance &amp; notes</h2>
          <p className="mt-1 text-sm text-shine-charcoal/70">
            Effective attendance applies admin overrides. Tutor notes are read-only here and are
            never edited in place.
          </p>
        </div>

        <dl className="grid grid-cols-2 gap-3 text-sm sm:grid-cols-5">
          <div>
            <dt className="text-xs text-shine-charcoal/60">Paired students</dt>
            <dd className="font-medium text-shine-charcoal">
              {attendanceDetail.summary.totalStudents}
            </dd>
          </div>
          <div>
            <dt className="text-xs text-shine-charcoal/60">Present</dt>
            <dd className="font-medium text-shine-charcoal">{attendanceDetail.summary.present}</dd>
          </div>
          <div>
            <dt className="text-xs text-shine-charcoal/60">Absent</dt>
            <dd className="font-medium text-shine-charcoal">{attendanceDetail.summary.absent}</dd>
          </div>
          <div>
            <dt className="text-xs text-shine-charcoal/60">Not recorded</dt>
            <dd className="font-medium text-shine-charcoal">
              {attendanceDetail.summary.notRecorded}
            </dd>
          </div>
          <div>
            <dt className="text-xs text-shine-charcoal/60">Missing notes</dt>
            <dd className="font-medium text-shine-charcoal">
              {attendanceDetail.summary.missingNotes}
            </dd>
          </div>
        </dl>

        {attendanceDetail.students.length === 0 ? (
          <p className="text-sm text-shine-charcoal/70">
            No confirmed pairings for this session yet.{" "}
            <Link
              href={`/admin/sessions/${session.id}/pairings`}
              className="font-medium text-shine-royal hover:underline"
            >
              Manage pairings
            </Link>
          </p>
        ) : (
          <ul className="space-y-4">
            {attendanceDetail.students.map((student) => (
              <li
                key={student.enrolmentId}
                className="space-y-3 rounded-xl border border-shine-sky bg-shine-mist/30 p-4"
              >
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <p className="text-sm font-semibold text-shine-charcoal">{student.name}</p>
                    <p className="text-xs text-shine-charcoal/60">
                      {student.grade} · Tutor: {student.tutorName}
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <AttendanceStatusBadge
                      status={student.attendance?.status ?? null}
                      override={student.attendance?.isAdminOverride}
                    />
                    {student.noteComplete ? (
                      <span className="rounded-full bg-emerald-100 px-2.5 py-1 text-xs font-medium text-emerald-800">
                        Notes complete
                      </span>
                    ) : (
                      <span className="rounded-full bg-amber-100 px-2.5 py-1 text-xs font-medium text-amber-900">
                        {student.attendance ? "Notes required" : "No log yet"}
                      </span>
                    )}
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-shine-charcoal/70">
                  <span>
                    {student.attendance
                      ? `Recorded by ${student.attendance.markedByName} on ${formatBusinessDate(
                          student.attendance.markedAt,
                        )}${
                          student.attendance.isAdminOverride
                            ? " — admin override (tutor cannot change)"
                            : ""
                        }`
                      : "Attendance not recorded yet."}
                  </span>
                  {student.attendance?.isAdminOverride ? null : (
                    <AdminOverrideAbsentButton
                      sessionId={session.id}
                      studentEnrolmentId={student.enrolmentId}
                      studentName={student.name}
                    />
                  )}
                </div>

                <div className="space-y-2">
                  <h3 className="text-sm font-semibold text-shine-charcoal">Tutor notes</h3>
                  {student.notes.length === 0 ? (
                    <p className="text-sm text-shine-charcoal/70">
                      No tutor notes have been submitted for this student.
                    </p>
                  ) : (
                    <ul className="space-y-2">
                      {student.notes.map((note) => (
                        <li
                          key={note.id}
                          className="rounded-lg border border-shine-sky bg-white p-3 text-sm"
                        >
                          <p className="text-xs text-shine-charcoal/60">
                            {note.tutorName} · {formatBusinessDate(note.updatedAt)}
                          </p>
                          <dl className="mt-2 grid gap-1.5 sm:grid-cols-2">
                            {note.covered ? (
                              <div>
                                <dt className="text-xs text-shine-charcoal/60">
                                  What was covered?
                                </dt>
                                <dd className="whitespace-pre-wrap">{note.covered}</dd>
                              </div>
                            ) : null}
                            {note.progress ? (
                              <div>
                                <dt className="text-xs text-shine-charcoal/60">
                                  Progress/understanding
                                </dt>
                                <dd className="whitespace-pre-wrap">{note.progress}</dd>
                              </div>
                            ) : null}
                            {note.followUp ? (
                              <div>
                                <dt className="text-xs text-shine-charcoal/60">Follow-up</dt>
                                <dd className="whitespace-pre-wrap">{note.followUp}</dd>
                              </div>
                            ) : null}
                            {note.handover ? (
                              <div>
                                <dt className="text-xs text-shine-charcoal/60">Handover</dt>
                                <dd className="whitespace-pre-wrap">{note.handover}</dd>
                              </div>
                            ) : null}
                          </dl>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>

      <div className="space-y-4 rounded-2xl border border-shine-sky bg-white p-5 shadow-sm">
        <div>
          <h2 className="text-lg font-semibold text-shine-charcoal">Admin notes</h2>
          <p className="mt-1 text-sm text-shine-charcoal/70">
            Separate from tutor notes. Tutor notes are preserved unchanged.
          </p>
        </div>
        {attendanceDetail.adminNotes.length === 0 ? (
          <p className="text-sm text-shine-charcoal/70">No admin notes yet.</p>
        ) : (
          <ul className="divide-y divide-shine-sky">
            {attendanceDetail.adminNotes.map((note) => (
              <li key={note.id} className="py-2 text-sm">
                <p className="text-xs text-shine-charcoal/60">
                  {note.authorName} · {formatBusinessDate(note.createdAt)}
                </p>
                <p className="mt-1 whitespace-pre-wrap text-shine-charcoal">{note.content}</p>
              </li>
            ))}
          </ul>
        )}
        <AddAdminNoteForm sessionId={session.id} />
      </div>

      <div className="space-y-4 rounded-2xl border border-shine-sky bg-white p-5 shadow-sm">
        <div>
          <h2 className="text-lg font-semibold text-shine-charcoal">Session change history</h2>
          <p className="mt-1 text-sm text-shine-charcoal/70">
            Official schedule changes applied after admin approval.
          </p>
        </div>
        {changeHistory.length === 0 ? (
          <p className="text-sm text-shine-charcoal/70">No session changes recorded yet.</p>
        ) : (
          <ul className="divide-y divide-shine-sky">
            {changeHistory.map((entry) => (
              <li key={entry.id} className="space-y-1 py-3 text-sm">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="font-medium text-shine-charcoal">
                    {entry.changeType === "CANCELLED" ? "Cancelled" : "Rescheduled"}
                  </p>
                  <span className="text-xs text-shine-charcoal/60">
                    {entry.actorName} · {formatBusinessDate(entry.createdAt)}
                  </span>
                </div>
                <p className="text-xs text-shine-charcoal/70">
                  Before: {snapshotLabel(entry.beforeData)}
                </p>
                <p className="text-xs text-shine-charcoal/70">
                  After: {snapshotLabel(entry.afterData)}
                </p>
              </li>
            ))}
          </ul>
        )}
      </div>
    </section>
  );
}
