"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import {
  assignConfirmedPairingAction,
  confirmPairingsAction,
  removeConfirmedPairingAction,
  savePairingDraftAction,
} from "@/app/(admin)/admin/pairings/actions";
import {
  cardClass,
  dangerButtonClass,
  primaryButtonClass,
  secondaryButtonClass,
} from "@/components/forms/styles";
import type {
  PairingAssignmentView,
  PairingHistoryView,
  PairingStudentView,
  PairingTutorView,
} from "@/src/modules/pairings";
import type { SessionStatus } from "@/src/modules/sessions/domain/status";
import { ENGLISH_LEVEL_LABELS, STUDENT_STATUS_LABELS } from "@/src/modules/students/domain/profile";
import { formatIsoDate, formatTimeRange } from "@/src/shared/time/calendar";
import { formatBusinessDate } from "@/src/shared/time/format";

export interface PairingSessionProp {
  id: string;
  date: string;
  startTime: string;
  endTime: string;
  capacity: number;
  status: SessionStatus;
  academicYearName: string;
}

type SelectedEntity =
  { type: "student"; enrolmentId: string } | { type: "tutor"; tutorProfileId: string };

const HISTORY_ACTION_LABELS: Record<PairingHistoryView["action"], string> = {
  CONFIRMED: "Confirmed",
  ASSIGNED: "Assigned",
  REMOVED: "Removed",
};

function HistoryRow({ item }: { item: PairingHistoryView }) {
  return (
    <li className="flex flex-wrap items-center justify-between gap-2 py-2 text-sm">
      <span className="text-shine-charcoal">
        <span className="font-medium">{item.actorName}</span>{" "}
        {HISTORY_ACTION_LABELS[item.action]?.toLowerCase()}: {item.studentName} → {item.tutorName}
      </span>
      <span className="text-xs text-shine-charcoal/60">
        {formatBusinessDate(new Date(item.createdAt))}
      </span>
    </li>
  );
}

export function PairingWorkspace({
  session,
  isConfirmed,
  initialAssignments,
  tutors,
  students,
  history,
}: {
  session: PairingSessionProp;
  isConfirmed: boolean;
  initialAssignments: PairingAssignmentView[];
  tutors: PairingTutorView[];
  students: PairingStudentView[];
  history: PairingHistoryView[];
}) {
  const router = useRouter();
  const [assignments, setAssignments] = useState<PairingAssignmentView[]>(initialAssignments);
  const [confirmedMode, setConfirmedMode] = useState(isConfirmed);
  const [selected, setSelected] = useState<SelectedEntity | null>(null);
  const [reviewOpen, setReviewOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [busy, setBusy] = useState(false);
  const [draftSavedAt, setDraftSavedAt] = useState<Date | null>(null);

  useEffect(() => {
    setConfirmedMode(isConfirmed);
  }, [isConfirmed]);

  useEffect(() => {
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setSelected(null);
        setReviewOpen(false);
      }
    }
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, []);

  const cancelled = session.status === "CANCELLED";
  const interactionDisabled = saving || busy || cancelled;

  const assignmentByStudent = new Map(
    assignments.map((assignment) => [assignment.studentEnrolmentId, assignment]),
  );
  const tutorNameById = new Map(tutors.map((tutor) => [tutor.id, tutor.displayName]));
  const tutorCounts = new Map<string, number>();
  for (const assignment of assignments) {
    tutorCounts.set(
      assignment.tutorProfileId,
      (tutorCounts.get(assignment.tutorProfileId) ?? 0) + 1,
    );
  }

  const assignedCount = assignments.length;
  const remaining = Math.max(session.capacity - assignedCount, 0);
  const tutorsWithStudents = new Set(assignments.map((assignment) => assignment.tutorProfileId))
    .size;
  const ratioLabel =
    assignedCount === 0 || tutorsWithStudents === 0
      ? "—"
      : `${(assignedCount / tutorsWithStudents).toFixed(2)}:1`;

  const studentsById = new Map(students.map((student) => [student.enrolmentId, student]));
  const assignedStudents = students.filter((student) =>
    assignmentByStudent.has(student.enrolmentId),
  );
  const unassignedStudents = students.filter(
    (student) => !assignmentByStudent.has(student.enrolmentId),
  );
  const assignedTutors = tutors
    .filter((tutor) => (tutorCounts.get(tutor.id) ?? 0) > 0)
    .sort((a, b) => a.displayName.localeCompare(b.displayName));
  const unassignedTutors = tutors
    .filter((tutor) => (tutorCounts.get(tutor.id) ?? 0) === 0)
    .sort((a, b) => a.displayName.localeCompare(b.displayName));

  function getAssignBlockReason(studentEnrolmentId: string, tutorProfileId: string): string | null {
    if (cancelled) {
      return "This session is cancelled and cannot be paired.";
    }
    const existing = assignmentByStudent.get(studentEnrolmentId);
    if (existing?.tutorProfileId === tutorProfileId) {
      return "This student is already paired with this tutor.";
    }
    if (!existing && assignedCount >= session.capacity) {
      return `Session capacity reached (${session.capacity} of ${session.capacity} students). Remove a student before adding another.`;
    }
    return null;
  }

  async function persistDraft(
    nextAssignments: PairingAssignmentView[],
    explicitSave = false,
  ): Promise<void> {
    if (interactionDisabled) {
      return;
    }
    setError(null);
    if (explicitSave) {
      setSuccess(null);
    }
    setSaving(true);
    try {
      const result = await savePairingDraftAction({
        sessionId: session.id,
        assignments: nextAssignments,
      });
      if (result.error) {
        setError(result.error);
        return;
      }
      setAssignments(nextAssignments);
      setDraftSavedAt(new Date());
      if (explicitSave) {
        setSuccess("Draft saved.");
      }
    } catch {
      setError("Unable to save the draft right now. Please try again.");
    } finally {
      setSaving(false);
    }
  }

  async function handleAssign(studentEnrolmentId: string, tutorProfileId: string): Promise<void> {
    const blockReason = getAssignBlockReason(studentEnrolmentId, tutorProfileId);
    if (blockReason) {
      setError(blockReason);
      return;
    }
    setError(null);
    setSuccess(null);

    if (!confirmedMode) {
      const nextAssignments = [
        ...assignments.filter((item) => item.studentEnrolmentId !== studentEnrolmentId),
        { studentEnrolmentId, tutorProfileId },
      ];
      await persistDraft(nextAssignments);
      return;
    }

    setBusy(true);
    try {
      const result = await assignConfirmedPairingAction({
        sessionId: session.id,
        studentEnrolmentId,
        tutorProfileId,
      });
      if (result.error) {
        setError(result.error);
        return;
      }
      setAssignments((current) => [
        ...current.filter((item) => item.studentEnrolmentId !== studentEnrolmentId),
        { studentEnrolmentId, tutorProfileId },
      ]);
      setSuccess(result.successMessage ?? "Pairing updated.");
      router.refresh();
    } catch {
      setError("Unable to update the pairing right now. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  async function handleRemove(studentEnrolmentId: string): Promise<void> {
    if (cancelled) {
      return;
    }
    setError(null);
    setSuccess(null);

    if (!confirmedMode) {
      await persistDraft(
        assignments.filter((item) => item.studentEnrolmentId !== studentEnrolmentId),
      );
      return;
    }

    setBusy(true);
    try {
      const result = await removeConfirmedPairingAction({
        sessionId: session.id,
        studentEnrolmentId,
      });
      if (result.error) {
        setError(result.error);
        return;
      }
      setAssignments((current) =>
        current.filter((item) => item.studentEnrolmentId !== studentEnrolmentId),
      );
      setSuccess(result.successMessage ?? "Pairing removed.");
      router.refresh();
    } catch {
      setError("Unable to remove the pairing right now. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  async function handleConfirm(): Promise<void> {
    if (assignments.length === 0) {
      setError("Assign at least one student before confirming pairings.");
      return;
    }
    setError(null);
    setSuccess(null);
    setBusy(true);
    try {
      const result = await confirmPairingsAction({
        sessionId: session.id,
        assignments,
      });
      if (result.error) {
        setError(result.error);
        return;
      }
      setReviewOpen(false);
      setSelected(null);
      setConfirmedMode(true);
      setSuccess(result.successMessage ?? "Pairings confirmed.");
      router.refresh();
    } catch {
      setError("Unable to confirm pairings right now. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  const selectedStudent =
    selected?.type === "student" ? (studentsById.get(selected.enrolmentId) ?? null) : null;
  const selectedTutor =
    selected?.type === "tutor"
      ? (tutors.find((tutor) => tutor.id === selected.tutorProfileId) ?? null)
      : null;

  function renderTutorGroup(title: string, group: PairingTutorView[]) {
    if (group.length === 0) {
      return null;
    }
    return (
      <div className="space-y-2">
        <h3 className="text-sm font-semibold text-shine-charcoal">{title}</h3>
        <ul className="space-y-3">
          {group.map((tutor) => {
            const count = tutorCounts.get(tutor.id) ?? 0;
            return (
              <li key={tutor.id}>
                <button
                  type="button"
                  onClick={() => setSelected({ type: "tutor", tutorProfileId: tutor.id })}
                  className={`w-full text-left ${cardClass} transition hover:border-shine-royal`}
                >
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <p className="text-sm font-semibold text-shine-charcoal">
                        {tutor.displayName}
                      </p>
                      <p className="text-xs text-shine-charcoal/60">
                        {count} student{count === 1 ? "" : "s"} paired
                      </p>
                    </div>
                    <span className="rounded-full bg-emerald-100 px-2.5 py-1 text-xs font-medium text-emerald-800">
                      Available
                    </span>
                  </div>
                  <p className="mt-2 text-xs text-shine-charcoal/60">
                    {tutor.previousPairings.length === 0
                      ? "No previous pairings"
                      : `Previous pairings: ${tutor.previousPairings
                          .slice(0, 3)
                          .map((item) => item.studentName)
                          .join(", ")}${tutor.previousPairings.length > 3 ? "…" : ""}`}
                  </p>
                  <p className="mt-1 text-xs text-shine-charcoal/60">
                    Tap to view details and add students
                  </p>
                </button>
              </li>
            );
          })}
        </ul>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className={`space-y-3 ${cardClass}`}>
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-shine-royal">
              Pairing workspace
            </h1>
            <p className="mt-1 text-sm text-shine-charcoal/70">
              {formatIsoDate(session.date)} · {formatTimeRange(session.startTime, session.endTime)}{" "}
              · {session.academicYearName}
            </p>
          </div>
          <span
            className={
              confirmedMode
                ? "rounded-full bg-emerald-100 px-2.5 py-1 text-xs font-medium text-emerald-800"
                : "rounded-full bg-amber-100 px-2.5 py-1 text-xs font-medium text-amber-900"
            }
          >
            {confirmedMode ? "Confirmed pairings" : "Draft pairings"}
          </span>
        </div>

        <dl className="grid grid-cols-2 gap-3 text-sm sm:grid-cols-4">
          <div>
            <dt className="text-xs text-shine-charcoal/60">Assigned students</dt>
            <dd className="font-medium text-shine-charcoal">
              {assignedCount} of {session.capacity} capacity
            </dd>
          </div>
          <div>
            <dt className="text-xs text-shine-charcoal/60">Remaining capacity</dt>
            <dd className="font-medium text-shine-charcoal">{remaining}</dd>
          </div>
          <div>
            <dt className="text-xs text-shine-charcoal/60">Student-to-tutor ratio</dt>
            <dd className="font-medium text-shine-charcoal">{ratioLabel}</dd>
          </div>
          <div>
            <dt className="text-xs text-shine-charcoal/60">Target ratio</dt>
            <dd className="text-shine-charcoal/80">1:1 (informational only)</dd>
          </div>
        </dl>

        {remaining === 0 ? (
          <p className="text-sm font-medium text-amber-900">
            Capacity reached — remove a student before adding another.
          </p>
        ) : null}
        {cancelled ? (
          <p className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">
            This session is cancelled and cannot be paired.
          </p>
        ) : null}
      </div>

      {error ? (
        <p
          role="alert"
          className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700"
        >
          {error}
        </p>
      ) : null}
      {success ? (
        <p
          role="status"
          className="rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-sm text-emerald-800"
        >
          {success}
        </p>
      ) : null}

      {confirmedMode ? (
        <p className="text-sm text-shine-charcoal/70">
          Confirmed pairings: changes save immediately, notify affected users when notifications are
          enabled, and are recorded in pairing history.
        </p>
      ) : (
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => void persistDraft(assignments, true)}
            disabled={interactionDisabled}
            className={secondaryButtonClass}
          >
            {saving ? "Saving…" : "Save draft"}
          </button>
          <button
            type="button"
            onClick={() => {
              setError(null);
              setReviewOpen(true);
            }}
            disabled={interactionDisabled}
            className={primaryButtonClass}
          >
            Confirm pairings
          </button>
          <span role="status" className="text-xs text-shine-charcoal/60">
            {saving
              ? "Autosaving draft…"
              : draftSavedAt
                ? `Autosaved ${draftSavedAt.toLocaleTimeString("en-GB", {
                    hour: "2-digit",
                    minute: "2-digit",
                    timeZone: "Asia/Hong_Kong",
                  })} HKT`
                : "Draft changes autosave"}
          </span>
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-2">
        <section className="space-y-3">
          <h2 className="text-lg font-semibold text-shine-charcoal">
            Students ({students.length})
          </h2>
          {students.length === 0 ? (
            <p className={`${cardClass} text-sm text-shine-charcoal/70`}>
              No active enrolled students for this academic year yet.
            </p>
          ) : (
            <ul className="space-y-3">
              {students.map((student) => {
                const current = assignmentByStudent.get(student.enrolmentId);
                const currentTutorName = current
                  ? (tutorNameById.get(current.tutorProfileId) ?? "Tutor")
                  : null;
                return (
                  <li key={student.enrolmentId}>
                    <button
                      type="button"
                      onClick={() =>
                        setSelected({ type: "student", enrolmentId: student.enrolmentId })
                      }
                      className={`w-full text-left ${cardClass} transition hover:border-shine-royal`}
                    >
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <div>
                          <p className="text-sm font-semibold text-shine-charcoal">
                            {student.name}
                          </p>
                          <p className="text-xs text-shine-charcoal/60">
                            {student.grade} · {student.school} ·{" "}
                            {ENGLISH_LEVEL_LABELS[student.englishLevel]}
                          </p>
                        </div>
                        <span
                          className={
                            current
                              ? "rounded-full bg-shine-sky px-2.5 py-1 text-xs font-medium text-shine-royal"
                              : "rounded-full bg-shine-charcoal/10 px-2.5 py-1 text-xs font-medium text-shine-charcoal/70"
                          }
                        >
                          {current ? `Paired with ${currentTutorName}` : "Unassigned"}
                        </span>
                      </div>
                      <p className="mt-2 text-xs text-shine-charcoal/60">
                        {current ? "Tap to change tutor or remove" : "Tap to assign a tutor"}
                      </p>
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </section>

        <section className="space-y-4">
          <h2 className="text-lg font-semibold text-shine-charcoal">Tutors ({tutors.length})</h2>
          {tutors.length === 0 ? (
            <p className={`${cardClass} text-sm text-shine-charcoal/70`}>
              No tutors are available for this session. Tutors appear here after submitting
              availability for this date.
            </p>
          ) : (
            <>
              {renderTutorGroup("Already assigned", assignedTutors)}
              {renderTutorGroup("Not assigned", unassignedTutors)}
            </>
          )}
        </section>
      </div>

      <section className={`space-y-3 ${cardClass}`}>
        <div>
          <h2 className="text-lg font-semibold text-shine-charcoal">Pairing history</h2>
          <p className="mt-1 text-sm text-shine-charcoal/70">
            Who changed what and when. Previous assignments are preserved.
          </p>
        </div>
        {history.length === 0 ? (
          <p className="text-sm text-shine-charcoal/70">No pairing changes recorded yet.</p>
        ) : (
          <>
            <ul className="divide-y divide-shine-sky">
              {history.slice(0, 5).map((item) => (
                <HistoryRow key={item.id} item={item} />
              ))}
            </ul>
            {history.length > 5 ? (
              <details>
                <summary className="cursor-pointer text-sm font-medium text-shine-royal">
                  View full history ({history.length})
                </summary>
                <ul className="mt-2 divide-y divide-shine-sky">
                  {history.map((item) => (
                    <HistoryRow key={item.id} item={item} />
                  ))}
                </ul>
              </details>
            ) : null}
          </>
        )}
      </section>

      {selectedStudent ? (
        <div className="fixed inset-0 z-30 flex items-end justify-center sm:items-center">
          <button
            type="button"
            aria-label="Close details"
            className="absolute inset-0 bg-shine-charcoal/20"
            onClick={() => setSelected(null)}
          />
          <div
            role="dialog"
            aria-modal="true"
            aria-label={`${selectedStudent.name} details`}
            className="relative z-10 max-h-[85vh] w-full max-w-lg overflow-y-auto rounded-t-2xl border border-shine-sky bg-white p-5 shadow-2xl sm:rounded-2xl"
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <h2 className="text-lg font-semibold text-shine-charcoal">
                  {selectedStudent.name}
                </h2>
                <p className="mt-1 text-xs text-shine-charcoal/60">
                  {selectedStudent.grade} · {selectedStudent.school} ·{" "}
                  {ENGLISH_LEVEL_LABELS[selectedStudent.englishLevel]} ·{" "}
                  {STUDENT_STATUS_LABELS[selectedStudent.status]}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelected(null)}
                className={secondaryButtonClass}
              >
                Close
              </button>
            </div>

            <div className="mt-4 space-y-4">
              <div>
                <h3 className="text-sm font-semibold text-shine-charcoal">Current pairing</h3>
                {assignmentByStudent.has(selectedStudent.enrolmentId) ? (
                  <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
                    <p className="text-sm text-shine-charcoal">
                      Paired with{" "}
                      <span className="font-medium">
                        {tutorNameById.get(
                          assignmentByStudent.get(selectedStudent.enrolmentId)?.tutorProfileId ??
                            "",
                        ) ?? "Tutor"}
                      </span>
                    </p>
                    <button
                      type="button"
                      disabled={interactionDisabled}
                      onClick={() => void handleRemove(selectedStudent.enrolmentId)}
                      className={dangerButtonClass}
                    >
                      Remove pairing
                    </button>
                  </div>
                ) : (
                  <p className="mt-1 text-sm text-shine-charcoal/70">Not paired yet.</p>
                )}
              </div>

              <div>
                <h3 className="text-sm font-semibold text-shine-charcoal">
                  {assignmentByStudent.has(selectedStudent.enrolmentId)
                    ? "Change tutor"
                    : "Assign to a tutor"}
                </h3>
                {tutors.length === 0 ? (
                  <p className="mt-1 text-sm text-shine-charcoal/70">
                    No tutors are available for this session.
                  </p>
                ) : (
                  <ul className="mt-2 space-y-2">
                    {tutors.map((tutor) => {
                      const existing = assignmentByStudent.get(selectedStudent.enrolmentId);
                      const isCurrent = existing?.tutorProfileId === tutor.id;
                      return (
                        <li key={tutor.id}>
                          <button
                            type="button"
                            disabled={interactionDisabled || isCurrent}
                            onClick={() => void handleAssign(selectedStudent.enrolmentId, tutor.id)}
                            className="flex w-full items-center justify-between gap-2 rounded-lg border border-shine-sky px-3 py-2 text-left text-sm transition hover:border-shine-royal disabled:cursor-not-allowed disabled:opacity-60"
                          >
                            <span className="font-medium text-shine-charcoal">
                              {tutor.displayName}
                            </span>
                            <span className="text-xs text-shine-charcoal/60">
                              {isCurrent
                                ? "Current tutor"
                                : `${tutorCounts.get(tutor.id) ?? 0} student${
                                    (tutorCounts.get(tutor.id) ?? 0) === 1 ? "" : "s"
                                  }`}
                            </span>
                          </button>
                        </li>
                      );
                    })}
                  </ul>
                )}
              </div>

              <div>
                <h3 className="text-sm font-semibold text-shine-charcoal">Previous tutors</h3>
                {selectedStudent.previousTutors.length === 0 ? (
                  <p className="mt-1 text-sm text-shine-charcoal/70">No previous tutors.</p>
                ) : (
                  <ul className="mt-1 space-y-1 text-sm text-shine-charcoal/80">
                    {selectedStudent.previousTutors.map((item, index) => (
                      <li key={`${item.tutorName}-${item.sessionDate}-${index}`}>
                        {item.tutorName} · {formatIsoDate(item.sessionDate)}
                      </li>
                    ))}
                  </ul>
                )}
              </div>

              <p className="text-xs text-shine-charcoal/60">
                Attendance summary and tutor notes for this student will appear here in Milestone 6.
                Tutor notes are visible to admins only.
              </p>
            </div>
          </div>
        </div>
      ) : null}

      {selectedTutor ? (
        <div className="fixed inset-0 z-30 flex items-end justify-center sm:items-center">
          <button
            type="button"
            aria-label="Close details"
            className="absolute inset-0 bg-shine-charcoal/20"
            onClick={() => setSelected(null)}
          />
          <div
            role="dialog"
            aria-modal="true"
            aria-label={`${selectedTutor.displayName} details`}
            className="relative z-10 max-h-[85vh] w-full max-w-lg overflow-y-auto rounded-t-2xl border border-shine-sky bg-white p-5 shadow-2xl sm:rounded-2xl"
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <h2 className="text-lg font-semibold text-shine-charcoal">
                  {selectedTutor.displayName}
                </h2>
                <p className="mt-1 text-xs text-shine-charcoal/60">
                  {selectedTutor.email} · {selectedTutor.contactNumber}
                </p>
                <p className="mt-1 text-xs font-medium text-emerald-800">
                  Available for this session · {tutorCounts.get(selectedTutor.id) ?? 0} student
                  {(tutorCounts.get(selectedTutor.id) ?? 0) === 1 ? "" : "s"} paired
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelected(null)}
                className={secondaryButtonClass}
              >
                Close
              </button>
            </div>

            <div className="mt-4 space-y-4">
              <div>
                <h3 className="text-sm font-semibold text-shine-charcoal">
                  Currently paired students
                </h3>
                {students.filter(
                  (student) =>
                    assignmentByStudent.get(student.enrolmentId)?.tutorProfileId ===
                    selectedTutor.id,
                ).length === 0 ? (
                  <p className="mt-1 text-sm text-shine-charcoal/70">No students paired yet.</p>
                ) : (
                  <ul className="mt-2 divide-y divide-shine-sky">
                    {students
                      .filter(
                        (student) =>
                          assignmentByStudent.get(student.enrolmentId)?.tutorProfileId ===
                          selectedTutor.id,
                      )
                      .map((student) => (
                        <li
                          key={student.enrolmentId}
                          className="flex items-center justify-between gap-2 py-2"
                        >
                          <span className="text-sm text-shine-charcoal">{student.name}</span>
                          <button
                            type="button"
                            disabled={interactionDisabled}
                            onClick={() => void handleRemove(student.enrolmentId)}
                            className={dangerButtonClass}
                          >
                            Remove
                          </button>
                        </li>
                      ))}
                  </ul>
                )}
              </div>

              <div>
                <h3 className="text-sm font-semibold text-shine-charcoal">Add students</h3>
                {students.filter(
                  (student) =>
                    assignmentByStudent.get(student.enrolmentId)?.tutorProfileId !==
                    selectedTutor.id,
                ).length === 0 ? (
                  <p className="mt-1 text-sm text-shine-charcoal/70">
                    All students are already paired with this tutor.
                  </p>
                ) : (
                  <ul className="mt-2 space-y-2">
                    {students
                      .filter(
                        (student) =>
                          assignmentByStudent.get(student.enrolmentId)?.tutorProfileId !==
                          selectedTutor.id,
                      )
                      .map((student) => {
                        const pairedElsewhere = assignmentByStudent.has(student.enrolmentId);
                        return (
                          <li key={student.enrolmentId}>
                            <button
                              type="button"
                              disabled={interactionDisabled}
                              onClick={() =>
                                void handleAssign(student.enrolmentId, selectedTutor.id)
                              }
                              className="flex w-full items-center justify-between gap-2 rounded-lg border border-shine-sky px-3 py-2 text-left text-sm transition hover:border-shine-royal disabled:cursor-not-allowed disabled:opacity-60"
                            >
                              <span className="font-medium text-shine-charcoal">
                                {student.name}
                              </span>
                              <span className="text-xs text-shine-charcoal/60">
                                {pairedElsewhere ? "Move to this tutor" : "Assign to this tutor"}
                              </span>
                            </button>
                          </li>
                        );
                      })}
                  </ul>
                )}
              </div>

              <div>
                <h3 className="text-sm font-semibold text-shine-charcoal">
                  Previous pairing history
                </h3>
                {selectedTutor.previousPairings.length === 0 ? (
                  <p className="mt-1 text-sm text-shine-charcoal/70">No previous pairings.</p>
                ) : (
                  <ul className="mt-1 space-y-1 text-sm text-shine-charcoal/80">
                    {selectedTutor.previousPairings.map((item, index) => (
                      <li key={`${item.studentName}-${item.sessionDate}-${index}`}>
                        {item.studentName} · {formatIsoDate(item.sessionDate)}
                      </li>
                    ))}
                  </ul>
                )}
              </div>

              <p className="text-xs text-shine-charcoal/60">
                Attendance summary and tutor notes for this tutor will appear here in Milestone 6.
              </p>
            </div>
          </div>
        </div>
      ) : null}

      {reviewOpen ? (
        <div className="fixed inset-0 z-40 flex items-end justify-center sm:items-center">
          <button
            type="button"
            aria-label="Close review"
            className="absolute inset-0 bg-shine-charcoal/20"
            onClick={() => setReviewOpen(false)}
          />
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Review pairings"
            className="relative z-10 max-h-[85vh] w-full max-w-lg overflow-y-auto rounded-t-2xl border border-shine-sky bg-white p-5 shadow-2xl sm:rounded-2xl"
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <h2 className="text-lg font-semibold text-shine-charcoal">Review pairings</h2>
                <p className="mt-1 text-xs text-shine-charcoal/60">
                  {formatIsoDate(session.date)} ·{" "}
                  {formatTimeRange(session.startTime, session.endTime)}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setReviewOpen(false)}
                className={secondaryButtonClass}
              >
                Back to pairing
              </button>
            </div>

            <div className="mt-4 space-y-4 text-sm">
              <p className="text-shine-charcoal/80">
                Capacity usage: {assignedCount} of {session.capacity} students ({remaining}{" "}
                remaining)
              </p>

              <div>
                <h3 className="text-sm font-semibold text-shine-charcoal">
                  Assigned students ({assignedStudents.length})
                </h3>
                {assignedStudents.length === 0 ? (
                  <p className="mt-1 text-shine-charcoal/70">No students assigned yet.</p>
                ) : (
                  <ul className="mt-1 space-y-1">
                    {assignedStudents.map((student) => (
                      <li key={student.enrolmentId} className="text-shine-charcoal/80">
                        {student.name} →{" "}
                        {tutorNameById.get(
                          assignmentByStudent.get(student.enrolmentId)?.tutorProfileId ?? "",
                        ) ?? "Tutor"}
                      </li>
                    ))}
                  </ul>
                )}
              </div>

              <div>
                <h3 className="text-sm font-semibold text-shine-charcoal">Tutor counts</h3>
                {assignedTutors.length === 0 ? (
                  <p className="mt-1 text-shine-charcoal/70">No tutors assigned yet.</p>
                ) : (
                  <ul className="mt-1 space-y-1">
                    {assignedTutors.map((tutor) => (
                      <li key={tutor.id} className="text-shine-charcoal/80">
                        {tutor.displayName}: {tutorCounts.get(tutor.id) ?? 0} student
                        {(tutorCounts.get(tutor.id) ?? 0) === 1 ? "" : "s"}
                      </li>
                    ))}
                  </ul>
                )}
              </div>

              <div>
                <h3 className="text-sm font-semibold text-shine-charcoal">
                  Unassigned students ({unassignedStudents.length})
                </h3>
                {unassignedStudents.length === 0 ? (
                  <p className="mt-1 text-shine-charcoal/70">All students are assigned.</p>
                ) : (
                  <>
                    <ul className="mt-1 space-y-1">
                      {unassignedStudents.map((student) => (
                        <li key={student.enrolmentId} className="text-shine-charcoal/80">
                          {student.name}
                        </li>
                      ))}
                    </ul>
                    <p className="mt-1 text-xs text-shine-charcoal/60">
                      Unassigned students will not be paired or notified. You can confirm with some
                      students unassigned.
                    </p>
                  </>
                )}
              </div>

              {assignments.length === 0 ? (
                <p className="text-sm text-red-700">
                  Assign at least one student before confirming pairings.
                </p>
              ) : null}

              <button
                type="button"
                disabled={busy || cancelled || assignments.length === 0}
                onClick={() => void handleConfirm()}
                className={primaryButtonClass}
              >
                {busy ? "Confirming…" : "Confirm pairings"}
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
