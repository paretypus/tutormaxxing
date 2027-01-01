import type { Metadata } from "next";
import Link from "next/link";
import { getTutorAvailabilityCalendar } from "@/src/modules/availability";
import { getTutorUpcomingSessions } from "@/src/modules/attendance";
import { listTutorChangeRequests } from "@/src/modules/change-requests";
import { requireRoleForPage } from "@/src/shared/auth/page-guards";
import { isAppError } from "@/src/shared/errors/app-error";
import { ROUTES } from "@/src/shared/navigation/routes";
import { formatIsoDate, formatMonthLabel, formatTimeRange } from "@/src/shared/time/calendar";

export const metadata: Metadata = {
  title: "Tutor dashboard",
};

function monthDaysTitle(month: string): string {
  const label = formatMonthLabel(month);
  const monthName = label.replace(/ \d{4}$/, "");
  return `${monthName} days`;
}

export default async function TutorDashboardPage() {
  const actor = await requireRoleForPage("TUTOR");

  let calendar: Awaited<ReturnType<typeof getTutorAvailabilityCalendar>> | null;
  let upcomingSessions: Awaited<ReturnType<typeof getTutorUpcomingSessions>>;
  let changeRequests: Awaited<ReturnType<typeof listTutorChangeRequests>>;
  try {
    calendar = await getTutorAvailabilityCalendar(actor);
  } catch (error) {
    if (!isAppError(error)) {
      throw error;
    }
    calendar = null;
  }
  try {
    upcomingSessions = await getTutorUpcomingSessions(actor);
  } catch (error) {
    if (!isAppError(error)) {
      throw error;
    }
    upcomingSessions = [];
  }
  try {
    changeRequests = await listTutorChangeRequests(actor);
  } catch (error) {
    if (!isAppError(error)) {
      throw error;
    }
    changeRequests = [];
  }

  const nextSession = upcomingSessions[0] ?? null;
  const availabilitySubmitted = calendar?.submission?.status === "SUBMITTED";
  const availabilityDraft = calendar?.submission?.status === "DRAFT";
  const availabilityMeta = !calendar
    ? ""
    : availabilityDraft
      ? "Draft saved. Not submitted."
      : !availabilitySubmitted
        ? "Not submitted."
        : `${calendar.commitment.selectedSessions} marked. ${
            calendar.commitment.remaining > 0
              ? `${calendar.commitment.remaining} more needed.`
              : "Monthly minimum met."
          }`;
  const pendingChangeCount = changeRequests.filter((request) => request.status === "PENDING").length;
  const changeRequestMeta =
    pendingChangeCount === 0
      ? "None waiting"
      : pendingChangeCount === 1
        ? "1 waiting"
        : `${pendingChangeCount} waiting`;

  return (
    <section className="space-y-4">
      <h1 className="page-title">Tutor dashboard</h1>

      {nextSession ? (
        <div className="feature">
          <h2 className="page-title">Next upcoming session</h2>
          <p className="board-when">
            {formatIsoDate(nextSession.date)}
            <br />
            {formatTimeRange(nextSession.startTime, nextSession.endTime)}
          </p>
          <p>
            {nextSession.students.length === 0
              ? "No students assigned yet."
              : `${nextSession.students.length} ${
                  nextSession.students.length === 1 ? "student" : "students"
                }: ${nextSession.students.map((student) => student.name).join(", ")}`}
          </p>
          <Link href={`/tutor/sessions/${nextSession.sessionId}/log`} className="btn">
            Log session
          </Link>
          <Link href={`/tutor/sessions/${nextSession.sessionId}`} className="btn btn-soft">
            View session
          </Link>
        </div>
      ) : (
        <div className="card">
          <h2 className="page-title">No upcoming session yet</h2>
          <p className="page-help">
            Your next session will appear here once you are paired with students.
          </p>
        </div>
      )}

      {calendar && !availabilitySubmitted ? (
        <p role="status" className="alert-warning">
          {availabilityDraft
            ? `${monthDaysTitle(calendar.month)} are saved as a draft and have not been submitted.`
            : `${monthDaysTitle(calendar.month)} have not been submitted.`}
        </p>
      ) : null}

      {calendar ? (
        <div className="row-list">
          <Link href={ROUTES.tutorAvailability} className="session-row">
            <div>
              <strong>{monthDaysTitle(calendar.month)}</strong>
              <span>{availabilityMeta}</span>
            </div>
            <span className="mark">{availabilitySubmitted ? "Open" : "Not submitted"}</span>
          </Link>
          <Link href={ROUTES.tutorChangeRequests} className="session-row">
            <div>
              <strong>Change Requests</strong>
              <span>{changeRequestMeta}</span>
            </div>
            <span className="mark">Open</span>
          </Link>
        </div>
      ) : (
        <>
          <p className="card page-help">
            Your tutor profile is not set up or you are not assigned to an active academic year yet.
            Contact a SHINE administrator.
          </p>
          <div className="row-list">
            <Link href={ROUTES.tutorChangeRequests} className="session-row">
              <div>
                <strong>Change Requests</strong>
                <span>{changeRequestMeta}</span>
              </div>
              <span className="mark">Open</span>
            </Link>
          </div>
        </>
      )}
    </section>
  );
}
