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
  type ChangeRequestStatus,
  type RiskFlagStatus,
} from "@/src/modules/change-requests";
import { requireRoleForPage } from "@/src/shared/auth/page-guards";
import { formatIsoDate, formatTimeRange } from "@/src/shared/time/calendar";
import { formatBusinessDate } from "@/src/shared/time/format";
import { ReviewChangeRequestForm } from "./review-change-request-form";
import { RiskFlagActions } from "./risk-flag-actions";

export const metadata: Metadata = {
  title: "Change requests",
};

const STATUS_STYLES: Record<ChangeRequestStatus, string> = {
  PENDING: "bg-amber-100 text-amber-900",
  APPROVED: "bg-emerald-100 text-emerald-800",
  REJECTED: "bg-red-100 text-red-800",
  WITHDRAWN: "bg-shine-charcoal/10 text-shine-charcoal/70",
};

const FLAG_STYLES: Record<RiskFlagStatus, string> = {
  OPEN: "bg-amber-100 text-amber-900",
  REVIEWED: "bg-shine-sky text-shine-royal",
  RESOLVED: "bg-emerald-100 text-emerald-800",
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

function RequestDetails({ request }: { request: AdminChangeRequestView }) {
  return (
    <div className="space-y-3 text-sm">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <span className="rounded-full bg-shine-sky px-2.5 py-1 text-xs font-medium text-shine-royal">
              {CHANGE_REQUEST_TYPE_LABELS[request.type]}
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
                Below monthly minimum warning
              </span>
            ) : null}
            {request.leadAgreementConfirmed ? (
              <span className="rounded-full bg-emerald-100 px-2.5 py-1 text-xs font-medium text-emerald-800">
                Lead agreement confirmed
              </span>
            ) : null}
          </div>
          <p className="mt-2 text-sm font-medium text-shine-charcoal">
            {request.requestedBy.name}{" "}
            <span className="font-normal text-shine-charcoal/60">
              ({request.requestedBy.email})
            </span>
          </p>
          <p className="text-xs text-shine-charcoal/60">
            Submitted {formatBusinessDate(request.createdAt)}
          </p>
        </div>
        {request.session ? (
          <Link
            href={`/admin/sessions/${request.session.id}`}
            className="text-sm font-medium text-shine-royal hover:underline"
          >
            Open session →
          </Link>
        ) : null}
      </div>

      <dl className="grid gap-2 sm:grid-cols-2">
        <div>
          <dt className="text-xs text-shine-charcoal/60">
            {request.type === "AVAILABILITY_CHANGE" ? "Availability change" : "Original slot"}
          </dt>
          <dd className="text-shine-charcoal">{originalSlotLabel(request)}</dd>
        </div>
        {request.type === "RESCHEDULE" && request.proposed ? (
          <div>
            <dt className="text-xs text-shine-charcoal/60">Proposed slot</dt>
            <dd className="text-shine-charcoal">
              {request.proposed.date ? formatIsoDate(request.proposed.date) : "—"} ·{" "}
              {request.proposed.startTime && request.proposed.endTime
                ? formatTimeRange(request.proposed.startTime, request.proposed.endTime)
                : "—"}
            </dd>
          </div>
        ) : null}
        <div>
          <dt className="text-xs text-shine-charcoal/60">Notice period</dt>
          <dd className="text-shine-charcoal">{formatNoticeDuration(request.noticeMinutes)}</dd>
        </div>
        <div>
          <dt className="text-xs text-shine-charcoal/60">Reason</dt>
          <dd className="whitespace-pre-wrap text-shine-charcoal">{request.reason}</dd>
        </div>
      </dl>

      {request.flags.length > 0 ? (
        <div className="space-y-2">
          <h3 className="text-sm font-semibold text-shine-charcoal">Risk flags</h3>
          <ul className="space-y-2">
            {request.flags.map((flag) => (
              <li
                key={flag.id}
                className="flex flex-wrap items-start justify-between gap-2 rounded-lg border border-shine-sky bg-shine-mist/40 p-3"
              >
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-sm font-medium text-shine-charcoal">
                      {RISK_RULE_LABELS[flag.ruleCode] ?? flag.ruleCode}
                    </span>
                    <span
                      className={`rounded-full px-2 py-0.5 text-xs font-medium ${
                        FLAG_STYLES[flag.status]
                      }`}
                    >
                      {RISK_FLAG_STATUS_LABELS[flag.status]}
                    </span>
                  </div>
                  {flag.details ? (
                    <p className="mt-1 text-xs text-shine-charcoal/70">{flag.details}</p>
                  ) : null}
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
          <ul className="mt-1 space-y-1 text-xs text-shine-charcoal/70">
            {request.recentRequests.map((item) => (
              <li key={item.id}>
                {item.summary} · {formatBusinessDate(item.createdAt)}
              </li>
            ))}
          </ul>
        </div>
      ) : (
        <p className="text-xs text-shine-charcoal/60">No recent change requests for this tutor.</p>
      )}

      {request.adminNote ? (
        <div>
          <h3 className="text-sm font-semibold text-shine-charcoal">Admin note</h3>
          <p className="mt-1 whitespace-pre-wrap text-sm text-shine-charcoal/80">
            {request.adminNote}
          </p>
        </div>
      ) : null}

      {request.reviewedAt ? (
        <p className="text-xs text-shine-charcoal/60">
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

  return (
    <section className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-shine-royal">Change Requests</h1>
        <p className="mt-1 text-sm text-shine-charcoal/70">
          Review reschedule, cancellation and availability change requests. Official schedule and
          availability changes happen only after approval.
        </p>
      </div>

      <div className="space-y-4">
        <h2 className="text-lg font-semibold text-shine-charcoal">
          Pending review ({pending.length})
        </h2>
        {pending.length === 0 ? (
          <p className={`${cardClass} text-sm text-shine-charcoal/70`}>
            No pending change requests.
          </p>
        ) : (
          <ul className="space-y-4">
            {pending.map((request) => (
              <li key={request.id} className={`space-y-4 ${cardClass}`}>
                <RequestDetails request={request} />
                <div className="border-t border-shine-sky pt-3">
                  <ReviewChangeRequestForm requestId={request.id} />
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>

      <div className="space-y-4">
        <h2 className="text-lg font-semibold text-shine-charcoal">
          Reviewed history ({history.length})
        </h2>
        {history.length === 0 ? (
          <p className={`${cardClass} text-sm text-shine-charcoal/70`}>No reviewed requests yet.</p>
        ) : (
          <ul className="space-y-4">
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
