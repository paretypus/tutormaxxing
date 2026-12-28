import type { Metadata } from "next";
import Link from "next/link";
import { cardClass, inputClass, labelClass, primaryButtonClass } from "@/components/forms/styles";
import { listAcademicYears } from "@/src/modules/academic-years";
import {
  getAdminAvailabilityOverview,
  listPendingAvailabilityChangeRequests,
  type AvailabilitySubmissionStatus,
} from "@/src/modules/availability";
import { requireRoleForPage } from "@/src/shared/auth/page-guards";
import { ROUTES } from "@/src/shared/navigation/routes";
import { formatIsoDate, formatMonthLabel, formatTimeRange } from "@/src/shared/time/calendar";
import { formatBusinessDate } from "@/src/shared/time/format";

export const metadata: Metadata = {
  title: "Availability",
};

const STATUS_LABELS: Record<AvailabilitySubmissionStatus, string> = {
  SUBMITTED: "Submitted",
  DRAFT: "Draft",
  NONE: "Not submitted",
};

const STATUS_STYLES: Record<AvailabilitySubmissionStatus, string> = {
  SUBMITTED: "bg-emerald-100 text-emerald-800",
  DRAFT: "bg-amber-100 text-amber-900",
  NONE: "bg-shine-charcoal/10 text-shine-charcoal/70",
};

export default async function AdminAvailabilityPage({
  searchParams,
}: {
  searchParams: Promise<{ academicYearId?: string | string[]; month?: string | string[] }>;
}) {
  const params = await searchParams;
  const actor = await requireRoleForPage("ADMIN");
  const yearParam = Array.isArray(params.academicYearId)
    ? params.academicYearId[0]
    : params.academicYearId;
  const monthParam = Array.isArray(params.month) ? params.month[0] : params.month;

  const [years, overview, pendingRequests] = await Promise.all([
    listAcademicYears(actor),
    getAdminAvailabilityOverview(actor, { academicYearId: yearParam, month: monthParam }),
    listPendingAvailabilityChangeRequests(actor),
  ]);

  if (!overview) {
    return (
      <section className="space-y-4">
        <h1 className="text-2xl font-bold tracking-tight text-shine-royal">Availability</h1>
        <div className={cardClass}>
          <p className="text-sm text-shine-charcoal/70">
            Create an academic year and assign tutors before reviewing availability.
          </p>
          <Link
            href={ROUTES.adminAcademicYears}
            className="mt-2 inline-block text-sm font-medium text-shine-royal hover:underline"
          >
            Go to academic years
          </Link>
        </div>
      </section>
    );
  }

  const months =
    overview.monthsWithSessions.length > 0 ? overview.monthsWithSessions : [overview.month];

  const summaryCards = [
    { label: "Active tutors", value: overview.summary.totalTutors },
    { label: "Submitted", value: overview.summary.submittedCount },
    { label: "Outstanding", value: overview.summary.outstandingCount },
    { label: "Below minimum", value: overview.summary.belowMinimumCount },
  ];

  return (
    <section className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-shine-royal">Availability</h1>
        <p className="mt-1 text-sm text-shine-charcoal/70">
          Track submissions, outstanding responses and monthly commitment across active tutors.
        </p>
      </div>

      <form method="get" className={`grid gap-3 sm:grid-cols-3 ${cardClass}`}>
        <div className="space-y-1.5">
          <label htmlFor="admin-availability-year" className={labelClass}>
            Academic year
          </label>
          <select
            id="admin-availability-year"
            name="academicYearId"
            defaultValue={overview.year.id}
            className={inputClass}
          >
            {years.map((year) => (
              <option key={year.id} value={year.id}>
                {year.name}
              </option>
            ))}
          </select>
        </div>
        <div className="space-y-1.5">
          <label htmlFor="admin-availability-month" className={labelClass}>
            Month
          </label>
          <select
            id="admin-availability-month"
            name="month"
            defaultValue={overview.month}
            className={inputClass}
          >
            {months.map((month) => (
              <option key={month} value={month}>
                {formatMonthLabel(month)}
              </option>
            ))}
          </select>
        </div>
        <div className="flex items-end">
          <button type="submit" className={primaryButtonClass}>
            View
          </button>
        </div>
      </form>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {summaryCards.map((card) => (
          <div key={card.label} className={cardClass}>
            <p className="text-xs font-medium text-shine-charcoal/60">{card.label}</p>
            <p className="mt-1 text-2xl font-bold text-shine-royal">{card.value}</p>
          </div>
        ))}
      </div>

      <div className={`space-y-4 ${cardClass}`}>
        <div>
          <h2 className="text-lg font-semibold text-shine-charcoal">
            Tutor availability · {formatMonthLabel(overview.month)}
          </h2>
          <p className="mt-1 text-sm text-shine-charcoal/70">
            Monthly commitment counts available days in submitted availability against the
            configured minimum of {overview.minimumSessions} sessions per month. Being available on
            a day covers both sessions scheduled that day.
          </p>
        </div>

        {overview.rows.length === 0 ? (
          <p className="text-sm text-shine-charcoal/70">
            No tutors are active members of this academic year yet.
          </p>
        ) : (
          <ul className="space-y-3">
            {overview.rows.map((row) => (
              <li
                key={row.tutorProfileId}
                className="rounded-xl border border-shine-sky bg-shine-mist/30 p-4"
              >
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <p className="text-sm font-medium text-shine-charcoal">{row.displayName}</p>
                    <p className="text-xs text-shine-charcoal/60">{row.email}</p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <span
                      className={`rounded-full px-2.5 py-1 text-xs font-medium ${STATUS_STYLES[row.submissionStatus]}`}
                    >
                      {STATUS_LABELS[row.submissionStatus]}
                    </span>
                    {row.submittedAt ? (
                      <span className="text-xs text-shine-charcoal/60">
                        {formatBusinessDate(row.submittedAt)}
                      </span>
                    ) : null}
                  </div>
                </div>
                <p className="mt-2 text-sm text-shine-charcoal/70">
                  {row.submissionStatus === "NONE"
                    ? "No availability submission yet."
                    : `${row.selectedCount} ${row.selectedCount === 1 ? "day" : "days"} selected${
                        row.submissionStatus === "DRAFT" ? " (draft, not submitted)" : ""
                      }.`}
                </p>
                <p className="mt-1 text-sm text-shine-charcoal/70">
                  Commitment: {row.commitment.selectedSessions} / {overview.minimumSessions}{" "}
                  available days (submitted)
                </p>
                <p
                  className={
                    row.commitment.met
                      ? "mt-1 text-sm font-medium text-emerald-800"
                      : "mt-1 text-sm font-medium text-amber-900"
                  }
                >
                  {row.commitment.met
                    ? "Meets minimum"
                    : `Below minimum (${row.commitment.remaining} short)`}
                </p>
              </li>
            ))}
          </ul>
        )}
      </div>

      <div className={`space-y-4 ${cardClass}`}>
        <div>
          <h2 className="text-lg font-semibold text-shine-charcoal">
            Pending availability change requests
          </h2>
          <p className="mt-1 text-sm text-shine-charcoal/70">
            Tutor requests to change submitted availability.{" "}
            <Link
              href={ROUTES.adminChangeRequests}
              className="font-medium text-shine-royal hover:underline"
            >
              Review in Change Requests →
            </Link>
          </p>
        </div>

        {pendingRequests.length === 0 ? (
          <p className="text-sm text-shine-charcoal/70">No pending availability change requests.</p>
        ) : (
          <ul className="divide-y divide-shine-sky">
            {pendingRequests.map((request) => (
              <li key={request.id} className="py-3">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <p className="text-sm font-medium text-shine-charcoal">{request.tutorName}</p>
                    <p className="text-xs text-shine-charcoal/60">{request.tutorEmail}</p>
                  </div>
                  <span className="rounded-full bg-amber-100 px-2.5 py-1 text-xs font-medium text-amber-900">
                    {request.requestedAvailability ? "Mark as available" : "Mark as unavailable"}
                  </span>
                </div>
                <p className="mt-2 text-sm text-shine-charcoal/70">
                  {request.academicYearName} · {formatIsoDate(request.date)}
                  {request.startTime && request.endTime
                    ? ` · ${formatTimeRange(request.startTime, request.endTime)}`
                    : ""}
                </p>
                <p className="mt-1 text-sm text-shine-charcoal/80">Reason: {request.reason}</p>
              </li>
            ))}
          </ul>
        )}
      </div>
    </section>
  );
}
