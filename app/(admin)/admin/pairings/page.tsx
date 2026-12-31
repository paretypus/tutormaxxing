import type { Metadata } from "next";
import Link from "next/link";
import { cardClass, primaryButtonClass } from "@/components/forms/styles";
import { listPairingSessions } from "@/src/modules/pairings";
import { requireRoleForPage } from "@/src/shared/auth/page-guards";
import { ROUTES } from "@/src/shared/navigation/routes";
import {
  formatIsoDate,
  formatTimeRange,
  todayIsoDateInBusinessTimezone,
} from "@/src/shared/time/calendar";

export const metadata: Metadata = {
  title: "Pairings",
};

const PAIRING_STATUS_LABELS: Record<string, string> = {
  NONE: "Not started",
  DRAFT: "Draft",
  CONFIRMED: "Confirmed",
};

export default async function AdminPairingsPage() {
  const actor = await requireRoleForPage("ADMIN");
  const sessions = await listPairingSessions(actor);
  const today = todayIsoDateInBusinessTimezone();
  const featured =
    sessions.find(
      (session) =>
        session.date >= today && session.status !== "CANCELLED" && session.status !== "COMPLETED",
    ) ?? null;
  const remaining = featured
    ? sessions.filter((session) => session.sessionId !== featured.sessionId)
    : sessions;

  return (
    <section className="space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="page-title">Pairings</h1>
          <p className="page-help">
            Select a session to pair enrolled students with available tutors.
          </p>
        </div>
        <Link href={ROUTES.adminSessions} className={primaryButtonClass}>
          Sessions
        </Link>
      </div>

      {sessions.length === 0 ? (
        <div className={cardClass}>
          <p className="page-help">
            No sessions exist yet. Create sessions and tutor availability before pairing.
          </p>
          <Link
            href={ROUTES.adminSessions}
            className="mt-2 inline-block text-sm font-medium text-shine-royal hover:underline"
          >
            Go to sessions
          </Link>
        </div>
      ) : (
        <>
          {featured ? (
            <div className="feature">
              <p className="board-when">
                {formatIsoDate(featured.date)}
                <br />
                {formatTimeRange(featured.startTime, featured.endTime)}
              </p>
              <p>
                {featured.assignedCount} of {featured.capacity} students paired.{" "}
                {featured.academicYearName}.
              </p>
              <p className="mark">
                {PAIRING_STATUS_LABELS[featured.pairingStatus] ?? featured.pairingStatus}
              </p>
              <Link
                href={`/admin/sessions/${featured.sessionId}/pairings`}
                className="btn"
              >
                Open pairing
              </Link>
            </div>
          ) : null}

          {remaining.length > 0 ? (
            <ul className="row-list">
              {remaining.map((session) => (
                <li key={session.sessionId}>
                  <Link
                    href={`/admin/sessions/${session.sessionId}/pairings`}
                    className="session-row"
                  >
                    <div>
                      <strong>{formatIsoDate(session.date)}</strong>
                      <span>
                        {formatTimeRange(session.startTime, session.endTime)} ·{" "}
                        {session.academicYearName} · {session.assignedCount} of {session.capacity}{" "}
                        students paired
                      </span>
                    </div>
                    <span className="mark">
                      {PAIRING_STATUS_LABELS[session.pairingStatus] ?? session.pairingStatus}
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          ) : null}
        </>
      )}
    </section>
  );
}
