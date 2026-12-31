import type { Metadata } from "next";
import Link from "next/link";
import { getAdminAvailabilityOverview } from "@/src/modules/availability";
import { listAdminChangeRequests } from "@/src/modules/change-requests";
import { listSessions } from "@/src/modules/sessions";
import { requireRoleForPage } from "@/src/shared/auth/page-guards";
import { ROUTES } from "@/src/shared/navigation/routes";
import {
  formatIsoDate,
  formatTimeRange,
  todayIsoDateInBusinessTimezone,
} from "@/src/shared/time/calendar";

export const metadata: Metadata = {
  title: "Admin dashboard",
};

export default async function AdminDashboardPage() {
  const actor = await requireRoleForPage("ADMIN");
  const today = todayIsoDateInBusinessTimezone();
  const [requests, sessions, overview] = await Promise.all([
    listAdminChangeRequests(actor),
    listSessions(actor, { fromDate: today, status: "OPEN" }),
    getAdminAvailabilityOverview(actor),
  ]);
  const pendingCount = requests.filter((request) => request.status === "PENDING").length;
  const nextSession = sessions[0] ?? null;
  const outstandingCount = overview?.summary.outstandingCount ?? 0;

  const nextSessionMeta = nextSession
    ? `${formatIsoDate(nextSession.date)}, ${formatTimeRange(nextSession.startTime, nextSession.endTime)}`
    : "No upcoming session";

  const availabilityMeta = !overview
    ? "No academic year yet"
    : outstandingCount === 0
      ? "All tutors have sent their days"
      : outstandingCount === 1
        ? "1 tutor has not sent their days"
        : `${outstandingCount} tutors have not sent their days`;

  return (
    <section className="space-y-4">
      <h1 className="page-title">Admin dashboard</h1>

      {pendingCount > 0 ? (
        <div className="feature">
          <p className="board-when">
            {pendingCount === 1
              ? "1 change request needs a decision"
              : `${pendingCount} change requests need a decision`}
          </p>
          <p>Approve or reject each request.</p>
          <Link href={ROUTES.adminChangeRequests} className="btn">
            Review requests
          </Link>
        </div>
      ) : (
        <div className="card">
          <h2 className="page-title">Nothing waiting for approval</h2>
          <p className="page-help">Open the next session or availability when you need to make a change.</p>
        </div>
      )}

      <div className="row-list">
        <Link href={ROUTES.adminSessions} className="session-row">
          <div>
            <strong>Next session</strong>
            <span>{nextSessionMeta}</span>
          </div>
          <span className="mark">Open</span>
        </Link>
        <Link href={ROUTES.adminAvailability} className="session-row">
          <div>
            <strong>Availability</strong>
            <span>{availabilityMeta}</span>
          </div>
          <span className="mark">Open</span>
        </Link>
      </div>
    </section>
  );
}
