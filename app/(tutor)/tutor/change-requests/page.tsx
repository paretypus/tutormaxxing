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
  type ChangeRequestType,
} from "@/src/modules/change-requests";
import { requireRoleForPage } from "@/src/shared/auth/page-guards";
import { isAppError } from "@/src/shared/errors/app-error";
import { formatIsoDate, formatTimeRange } from "@/src/shared/time/calendar";
import { formatBusinessDate } from "@/src/shared/time/format";

export const metadata: Metadata = {
  title: "Change requests",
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
          <h1 className="page-title">Change Requests</h1>
          <p className={`${cardClass} page-help`}>{error.message}</p>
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
      <li key={request.id} className={`${cardClass} space-y-2`}>
        <div className="student-head">
          <div>
            <strong className="text-base font-bold text-shine-charcoal">{typeLabel}</strong>
            <p className="page-help">Submitted {formatBusinessDate(request.createdAt)}</p>
          </div>
          <span className="mark">{CHANGE_REQUEST_STATUS_LABELS[request.status]}</span>
        </div>

        {request.commitmentWarningTriggered ? (
          <p role="status" className="alert-warning">
            Below minimum warning
          </p>
        ) : null}

        <div className="notes">
          {request.session ? (
            <div>
              <p className="field-label">
                {request.type === "RESCHEDULE" ? "Original slot" : "Session"}
              </p>
              <p>
                {request.academicYearName ? `${request.academicYearName} · ` : ""}
                {originalSessionLabel(request.session)}
              </p>
            </div>
          ) : null}
          {request.availability ? (
            <div>
              <p className="field-label">Availability change</p>
              <p>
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
              <p className="field-label">Proposed slot</p>
              <p>
                {formatIsoDate(request.proposed.date)}
                {request.proposed.startTime && request.proposed.endTime
                  ? ` · ${formatTimeRange(request.proposed.startTime, request.proposed.endTime)}`
                  : ""}
              </p>
            </div>
          ) : null}
          {request.noticeMinutes !== null ? (
            <div>
              <p className="field-label">Notice period</p>
              <p>{formatNoticeDuration(request.noticeMinutes)}</p>
            </div>
          ) : null}
          <div className="span">
            <p className="field-label">Reason</p>
            <p className="whitespace-pre-wrap">{request.reason}</p>
          </div>
          {request.adminNote ? (
            <div className="span">
              <p className="field-label">Admin note</p>
              <p className="whitespace-pre-wrap">{request.adminNote}</p>
            </div>
          ) : null}
        </div>

        {request.flags.length > 0 ? (
          <div className="space-y-1">
            {request.flags.map((flag) => (
              <p key={flag.id} className="page-help">
                Flagged: {RISK_RULE_LABELS[flag.ruleCode] ?? flag.ruleCode} ·{" "}
                {RISK_FLAG_STATUS_LABELS[flag.status]}
              </p>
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
    <section className="space-y-4">
      <div>
        <h1 className="page-title">Change Requests</h1>
        <p className="page-help">
          Ask an admin before a submitted day changes. Official availability changes happen only
          after admin approval.
        </p>
      </div>

      <div>
        <h2 className="list-head">Pending review ({pending.length})</h2>
        {pending.length === 0 ? (
          <p className={`${cardClass} page-help mt-3`}>
            No pending requests. Open Availability to request a change or cancellation.
          </p>
        ) : (
          <ul className="row-list">{pending.map(renderRequest)}</ul>
        )}
      </div>

      <div>
        <h2 className="list-head">History ({history.length})</h2>
        {history.length === 0 ? (
          <p className={`${cardClass} page-help mt-3`}>No reviewed requests yet.</p>
        ) : (
          <ul className="row-list">{history.map(renderRequest)}</ul>
        )}
      </div>
    </section>
  );
}
