import type { Metadata } from "next";
import Link from "next/link";
import { cardClass } from "@/components/forms/styles";
import {
  CHANGE_REQUEST_STATUS_LABELS,
  CHANGE_REQUEST_TYPE_LABELS,
  RISK_FLAG_STATUS_LABELS,
  RISK_RULE_LABELS,
  formatNoticeDuration,
  listAdminChangeRequests,
  type AdminChangeRequestView,
} from "@/src/modules/change-requests";
import { requireRoleForPage } from "@/src/shared/auth/page-guards";
import { formatIsoDate, formatTimeRange } from "@/src/shared/time/calendar";
import { formatBusinessDate } from "@/src/shared/time/format";
import { ReviewChangeRequestForm } from "./review-change-request-form";
import { RiskFlagActions } from "./risk-flag-actions";

export const metadata: Metadata = {
  title: "Change requests",
};

function requestSortDate(request: AdminChangeRequestView): string {
  return request.session?.date ?? request.availability?.date ?? formatNoticeDate(request.createdAt);
}

function formatNoticeDate(date: Date): string {
  return date.toISOString().slice(0, 10);
}

function originalSlotLabel(request: AdminChangeRequestView): string {
  if (request.type === "AVAILABILITY_CHANGE" && request.availability) {
    const date = request.availability.date ? formatIsoDate(request.availability.date) : "—";
    return `${request.availability.academicYearName} · ${date} · ${
      request.availability.requestedAvailability ? "Mark as available" : "Mark as unavailable"
    }`;
  }
  const snapshot = request.originalSessionSnapshot;
  if (snapshot) {
    return `${formatIsoDate(snapshot.date)} · ${formatTimeRange(
      snapshot.startTime,
      snapshot.endTime,
    )}`;
  }
  if (request.session) {
    return `${request.session.academicYearName} · ${formatIsoDate(
      request.session.date,
    )} · ${formatTimeRange(request.session.startTime, request.session.endTime)}`;
  }
  return "—";
}

function requestSummary(request: AdminChangeRequestView): string {
  if (request.type === "AVAILABILITY_CHANGE" && request.availability) {
    const date = request.availability.date ? formatIsoDate(request.availability.date) : "a date";
    const change = request.availability.requestedAvailability
      ? "mark " + date + " available"
      : "mark " + date + " unavailable";
    return `${request.requestedBy.name} asked to ${change}.`;
  }
  if (request.type === "CANCELLATION") {
    return `${request.requestedBy.name} asked to cancel ${originalSlotLabel(request)}.`;
  }
  return `${request.requestedBy.name} asked to reschedule ${originalSlotLabel(request)}.`;
}

function RequestDetails({ request }: { request: AdminChangeRequestView }) {
  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <p>
            <strong className="text-shine-charcoal">{request.requestedBy.name}</strong>
          </p>
          <p className="page-help">{request.requestedBy.email}</p>
          <p className="page-help">Submitted {formatBusinessDate(request.createdAt)}</p>
          <p className="page-help">{CHANGE_REQUEST_TYPE_LABELS[request.type]}</p>
          {request.commitmentWarningTriggered ? (
            <p role="status" className="alert-warning">
              Below monthly minimum warning
            </p>
          ) : null}
          {request.leadAgreementConfirmed ? (
            <p className="page-help">Lead agreement confirmed</p>
          ) : null}
        </div>
        <span className="mark">{CHANGE_REQUEST_STATUS_LABELS[request.status]}</span>
      </div>

      {request.session ? (
        <Link
          href={`/admin/sessions/${request.session.id}`}
          className="text-sm font-medium text-shine-royal hover:underline"
        >
          Open session →
        </Link>
      ) : null}

      <dl className="grid gap-2 sm:grid-cols-2">
        <div>
          <dt className="page-help">
            {request.type === "AVAILABILITY_CHANGE" ? "Availability change" : "Original slot"}
          </dt>
          <dd className="text-shine-charcoal">{originalSlotLabel(request)}</dd>
        </div>
        {request.type === "RESCHEDULE" && request.proposed ? (
          <div>
            <dt className="page-help">Proposed slot</dt>
            <dd className="text-shine-charcoal">
              {request.proposed.date ? formatIsoDate(request.proposed.date) : "—"} ·{" "}
              {request.proposed.startTime && request.proposed.endTime
                ? formatTimeRange(request.proposed.startTime, request.proposed.endTime)
                : "—"}
            </dd>
          </div>
        ) : null}
        <div>
          <dt className="page-help">Notice period</dt>
          <dd className="text-shine-charcoal">{formatNoticeDuration(request.noticeMinutes)}</dd>
        </div>
        <div>
          <dt className="page-help">Reason</dt>
          <dd className="whitespace-pre-wrap text-shine-charcoal">{request.reason}</dd>
        </div>
      </dl>

      {request.flags.length > 0 ? (
        <div className="space-y-2">
          <h3 className="text-sm font-semibold text-shine-charcoal">Risk flags</h3>
          <ul className="space-y-2">
            {request.flags.map((flag) => (
              <li key={flag.id} className="inset flex flex-wrap items-start justify-between gap-2">
                <div>
                  <p className="text-sm font-medium text-shine-charcoal">
                    {RISK_RULE_LABELS[flag.ruleCode] ?? flag.ruleCode}
                  </p>
                  <p className="mark">{RISK_FLAG_STATUS_LABELS[flag.status]}</p>
                  {flag.details ? <p className="page-help">{flag.details}</p> : null}
                </div>
                <RiskFlagActions flagId={flag.id} status={flag.status} />
              </li>
            ))}
          </ul>
        </div>
      ) : null}

      {request.recentRequests.length > 0 ? (
        <div>
          <h3 className="text-sm font-semibold text-shine-charcoal">Recent change requests</h3>
          <ul className="mt-1 space-y-1 page-help">
            {request.recentRequests.map((item) => (
              <li key={item.id}>
                {item.summary} · {formatBusinessDate(item.createdAt)}
              </li>
            ))}
          </ul>
        </div>
      ) : (
        <p className="page-help">No recent change requests for this tutor.</p>
      )}

      {request.adminNote ? (
        <div>
          <h3 className="text-sm font-semibold text-shine-charcoal">Admin note</h3>
          <p className="mt-1 whitespace-pre-wrap page-help">{request.adminNote}</p>
        </div>
      ) : null}

      {request.reviewedAt ? (
        <p className="page-help">
          Reviewed by {request.reviewedByName ?? "admin"} on{" "}
          {formatBusinessDate(request.reviewedAt)}
        </p>
      ) : null}
    </div>
  );
}

export default async function AdminChangeRequestsPage() {
  const actor = await requireRoleForPage("ADMIN");
  const requests = await listAdminChangeRequests(actor);

  const pending = requests
    .filter((request) => request.status === "PENDING")
    .sort((a, b) => {
      const dateCompare = requestSortDate(a).localeCompare(requestSortDate(b));
      return dateCompare !== 0 ? dateCompare : a.createdAt.getTime() - b.createdAt.getTime();
    });
  const history = requests.filter((request) => request.status !== "PENDING");
  const firstPending = pending[0] ?? null;

  return (
    <section className="space-y-4">
      <div>
        <h1 className="page-title">Change Requests</h1>
        <p className="page-help">
          Review reschedule, cancellation and availability change requests. Official schedule and
          availability changes happen only after approval.
        </p>
      </div>

      {firstPending ? (
        <div className="feature">
          <p className="board-when">
            {pending.length === 1
              ? "1 request needs a decision"
              : `${pending.length} requests need a decision`}
          </p>
          <p>{requestSummary(firstPending)}</p>
        </div>
      ) : null}

      <div>
        <h2 className="list-head">Pending review ({pending.length})</h2>
        {pending.length === 0 ? (
          <p className={`${cardClass} page-help`}>No pending change requests.</p>
        ) : (
          <ul className="row-list">
            {pending.map((request) => (
              <li key={request.id} className={`space-y-4 ${cardClass}`}>
                <RequestDetails request={request} />
                <ReviewChangeRequestForm requestId={request.id} />
              </li>
            ))}
          </ul>
        )}
      </div>

      <div>
        <h2 className="list-head">Reviewed history ({history.length})</h2>
        {history.length === 0 ? (
          <p className={`${cardClass} page-help`}>No reviewed requests yet.</p>
        ) : (
          <ul className="row-list">
            {history.map((request) => (
              <li key={request.id} className={cardClass}>
                <RequestDetails request={request} />
              </li>
            ))}
          </ul>
        )}
      </div>
    </section>
  );
}
