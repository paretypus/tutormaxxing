import type { Metadata } from "next";
import Link from "next/link";
import { cardClass } from "@/components/forms/styles";
import {
  CHANGE_REQUEST_STATUS_LABELS,
  CHANGE_REQUEST_TYPE_LABELS,
  RISK_FLAG_STATUS_LABELS,
  RISK_RULE_LABELS,
  formatNoticeDuration,
  listTutorChangeRequests,
  type ChangeRequestStatus,
  type ChangeRequestType,
} from "@/src/modules/change-requests";
import { requireRoleForPage } from "@/src/shared/auth/page-guards";
import { isAppError } from "@/src/shared/errors/app-error";
import { formatIsoDate, formatTimeRange } from "@/src/shared/time/calendar";
import { formatBusinessDate } from "@/src/shared/time/format";

export const metadata: Metadata = {
  title: "Change requests",
};

const STATUS_STYLES: Record<ChangeRequestStatus, string> = {
  PENDING: "bg-amber-100 text-amber-900",
  APPROVED: "bg-emerald-100 text-emerald-800",
  REJECTED: "bg-red-100 text-red-800",
  WITHDRAWN: "bg-shine-charcoal/10 text-shine-charcoal/70",
};

function originalSessionLabel(
  session: NonNullable<Awaited<ReturnType<typeof listTutorChangeRequests>>[number]["session"]>,
): string {
  const original = session.original;
  if (original) {
    return `${formatIsoDate(original.date)} · ${formatTimeRange(
      original.startTime,
      original.endTime,
    )}`;
  }
  return `${formatIsoDate(session.date)} · ${formatTimeRange(session.startTime, session.endTime)}`;
}

export default async function TutorChangeRequestsPage() {
  const actor = await requireRoleForPage("TUTOR");

  let requests: Awaited<ReturnType<typeof listTutorChangeRequests>>;
  try {
    requests = await listTutorChangeRequests(actor);
  } catch (error) {
    if (isAppError(error)) {
      return (
        <section className="space-y-4">
          <h1 className="text-2xl font-bold tracking-tight text-shine-royal">Change Requests</h1>
          <p className={`${cardClass} text-sm text-shine-charcoal/70`}>{error.message}</p>
        </section>
      );
    }
    throw error;
  }

  const pending = requests.filter((request) => request.status === "PENDING");
  const history = requests.filter((request) => request.status !== "PENDING");

  function renderRequest(request: (typeof requests)[number]) {
    const typeLabel = CHANGE_REQUEST_TYPE_LABELS[request.type as ChangeRequestType];
    return (
      <li key={request.id} className={`space-y-2 ${cardClass}`}>
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2">
            <span className="rounded-full bg-shine-sky px-2.5 py-1 text-xs font-medium text-shine-royal">
              {typeLabel}
            </span>
            <span
              className={`rounded-full px-2.5 py-1 text-xs font-medium ${
                STATUS_STYLES[request.status]
              }`}
            >
              {CHANGE_REQUEST_STATUS_LABELS[request.status]}
            </span>
            {request.commitmentWarningTriggered ? (
              <span className="rounded-full bg-amber-100 px-2.5 py-1 text-xs font-medium text-amber-900">
                Below minimum warning
              </span>
            ) : null}
          </div>
          <span className="text-xs text-shine-charcoal/60">
            Submitted {formatBusinessDate(request.createdAt)}
          </span>
        </div>

        <div className="grid gap-2 text-sm sm:grid-cols-2">
          {request.session ? (
            <div>
              <p className="text-xs text-shine-charcoal/60">
                {request.type === "RESCHEDULE" ? "Original slot" : "Session"}
              </p>
              <p className="text-shine-charcoal">
                {request.academicYearName ? `${request.academicYearName} · ` : ""}
                {originalSessionLabel(request.session)}
              </p>
            </div>
          ) : null}
          {request.availability ? (
            <div>
              <p className="text-xs text-shine-charcoal/60">Availability change</p>
              <p className="text-shine-charcoal">
                {request.academicYearName ? `${request.academicYearName} · ` : ""}
                {request.availability.date ? formatIsoDate(request.availability.date) : "—"} ·{" "}
                {request.availability.requestedAvailability
                  ? "Mark as available"
                  : "Mark as unavailable"}
              </p>
            </div>
          ) : null}
          {request.proposed && request.proposed.date ? (
            <div>
              <p className="text-xs text-shine-charcoal/60">Proposed slot</p>
              <p className="text-shine-charcoal">
                {formatIsoDate(request.proposed.date)}
                {request.proposed.startTime && request.proposed.endTime
                  ? ` · ${formatTimeRange(request.proposed.startTime, request.proposed.endTime)}`
                  : ""}
              </p>
            </div>
          ) : null}
          {request.noticeMinutes !== null ? (
            <div>
              <p className="text-xs text-shine-charcoal/60">Notice period</p>
              <p className="text-shine-charcoal">{formatNoticeDuration(request.noticeMinutes)}</p>
            </div>
          ) : null}
          <div>
            <p className="text-xs text-shine-charcoal/60">Reason</p>
            <p className="whitespace-pre-wrap text-shine-charcoal">{request.reason}</p>
          </div>
          {request.adminNote ? (
            <div>
              <p className="text-xs text-shine-charcoal/60">Admin note</p>
              <p className="whitespace-pre-wrap text-shine-charcoal">{request.adminNote}</p>
            </div>
          ) : null}
        </div>

        {request.flags.length > 0 ? (
          <div className="flex flex-wrap gap-1.5">
            {request.flags.map((flag) => (
              <span
                key={flag.id}
                className="rounded-full bg-amber-100 px-2.5 py-1 text-xs font-medium text-amber-900"
              >
                Flagged: {RISK_RULE_LABELS[flag.ruleCode] ?? flag.ruleCode} ·{" "}
                {RISK_FLAG_STATUS_LABELS[flag.status]}
              </span>
            ))}
          </div>
        ) : null}

        {request.session ? (
          <Link
            href={`/tutor/sessions/${request.session.id}`}
            className="inline-block text-sm font-medium text-shine-royal hover:underline"
          >
            View session →
          </Link>
        ) : null}
      </li>
    );
  }

  return (
    <section className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-shine-royal">Change Requests</h1>
        <p className="mt-1 text-sm text-shine-charcoal/70">
          Your availability change and cancellation requests. Official availability changes happen
          only after admin approval.
        </p>
      </div>

      <div className="space-y-3">
        <h2 className="text-lg font-semibold text-shine-charcoal">
          Pending review ({pending.length})
        </h2>
        {pending.length === 0 ? (
          <p className={`${cardClass} text-sm text-shine-charcoal/70`}>
            No pending requests. Open Availability to request a change or cancellation.
          </p>
        ) : (
          <ul className="space-y-3">{pending.map(renderRequest)}</ul>
        )}
      </div>

      <div className="space-y-3">
        <h2 className="text-lg font-semibold text-shine-charcoal">History ({history.length})</h2>
        {history.length === 0 ? (
          <p className={`${cardClass} text-sm text-shine-charcoal/70`}>No reviewed requests yet.</p>
        ) : (
          <ul className="space-y-3">{history.map(renderRequest)}</ul>
        )}
      </div>
    </section>
  );
}
