import type { Metadata } from "next";
import Link from "next/link";
import { cardClass, primaryButtonClass } from "@/components/forms/styles";
import { SessionStatusBadge } from "@/components/sessions/status-badge";
import { listPairingSessions } from "@/src/modules/pairings";
import { requireRoleForPage } from "@/src/shared/auth/page-guards";
import { ROUTES } from "@/src/shared/navigation/routes";
import { formatIsoDate, formatTimeRange } from "@/src/shared/time/calendar";

export const metadata: Metadata = {
  title: "Pairings",
};

const PAIRING_STATUS_LABELS: Record<string, string> = {
  NONE: "Not started",
  DRAFT: "Draft",
  CONFIRMED: "Confirmed",
};

const PAIRING_STATUS_STYLES: Record<string, string> = {
  NONE: "bg-shine-charcoal/10 text-shine-charcoal/70",
  DRAFT: "bg-amber-100 text-amber-900",
  CONFIRMED: "bg-emerald-100 text-emerald-800",
};

export default async function AdminPairingsPage() {
  const actor = await requireRoleForPage("ADMIN");
  const sessions = await listPairingSessions(actor);

  return (
    <section className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-shine-royal">Pairings</h1>
          <p className="mt-1 text-sm text-shine-charcoal/70">
            Select a session to pair enrolled students with available tutors.
          </p>
        </div>
        <Link href={ROUTES.adminSessions} className={primaryButtonClass}>
          Sessions
        </Link>
      </div>

      {sessions.length === 0 ? (
        <div className={cardClass}>
          <p className="text-sm text-shine-charcoal/70">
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
        <ul className="grid gap-4 md:grid-cols-2">
          {sessions.map((session) => (
            <li key={session.sessionId} className={cardClass}>
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <Link
                    href={`/admin/sessions/${session.sessionId}/pairings`}
                    className="text-base font-semibold text-shine-royal hover:underline"
                  >
                    {formatIsoDate(session.date)}
                  </Link>
                  <p className="mt-1 text-sm text-shine-charcoal/70">
                    {formatTimeRange(session.startTime, session.endTime)} ·{" "}
                    {session.academicYearName}
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <SessionStatusBadge status={session.status} />
                  <span
                    className={`rounded-full px-2.5 py-1 text-xs font-medium ${
                      PAIRING_STATUS_STYLES[session.pairingStatus] ?? PAIRING_STATUS_STYLES.NONE
                    }`}
                  >
                    {PAIRING_STATUS_LABELS[session.pairingStatus] ?? session.pairingStatus}
                  </span>
                </div>
              </div>
              <p className="mt-3 text-sm text-shine-charcoal/70">
                {session.assignedCount} of {session.capacity} students paired
              </p>
              <Link
                href={`/admin/sessions/${session.sessionId}/pairings`}
                className="mt-3 inline-block text-sm font-medium text-shine-royal hover:underline"
              >
                Open pairing workspace →
              </Link>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
