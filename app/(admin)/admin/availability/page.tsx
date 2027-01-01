import type { Metadata } from "next";
import Link from "next/link";
import { AdminFilterForm } from "@/components/forms/admin-filter-form";
import { cardClass, inputClass, labelClass, primaryButtonClass } from "@/components/forms/styles";
import { listAcademicYears } from "@/src/modules/academic-years";
import {
  getAdminAvailabilityOverview,
  listPendingAvailabilityChangeRequests,
} from "@/src/modules/availability";
import { requireRoleForPage } from "@/src/shared/auth/page-guards";
import { ROUTES } from "@/src/shared/navigation/routes";
import { formatIsoDate, formatMonthLabel, formatTimeRange } from "@/src/shared/time/calendar";
import { formatBusinessDate } from "@/src/shared/time/format";

export const metadata: Metadata = {
  title: "Availability",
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
        <h1 className="page-title">Availability</h1>
        <div className={cardClass}>
          <p className="page-help">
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

  return (
    <section className="space-y-4">
      <div>
        <h1 className="page-title">Availability</h1>
        <p className="page-help">
          Track submissions, marked dates and monthly commitment across active tutors.
        </p>
      </div>

      <div className="admin-list-tools">
        <AdminFilterForm desktopClassName={`grid gap-3 sm:grid-cols-3 ${cardClass}`}>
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
        </AdminFilterForm>
      </div>

      {overview.dateSummaries.length > 0 ? (
        <div>
          <h2 className="list-head">Session dates · {formatMonthLabel(overview.month)}</h2>
          <p className="page-help">
            Submitted tutors marked available. Draft selections are not counted here.
          </p>
          <ul className="row-list">
            {overview.dateSummaries.map((summary) => (
              <li key={summary.date}>
                <div className="session-row">
                  <div>
                    <strong>{formatIsoDate(summary.date)}</strong>
                    <span>
                      {summary.sessionCount} {summary.sessionCount === 1 ? "session" : "sessions"}
                    </span>
                  </div>
                  <span className="mark">{summary.submittedAvailableCount} available</span>
                </div>
              </li>
            ))}
          </ul>
        </div>
      ) : null}

      {overview.rows.length > 0 && overview.dates.length > 0 ? (
        <div className={`${cardClass} availability-grid`}>
          <h2 className="text-lg font-semibold text-shine-charcoal">
            Marked dates · {formatMonthLabel(overview.month)}
          </h2>
          <p className="page-help">
            Each cell shows whether the tutor marked that date. Draft marks are labelled.
          </p>
          <table>
            <thead>
              <tr>
                <th scope="col">Tutor</th>
                {overview.dates.map((date, index) => (
                  <th key={date} scope="col">
                    {index === 0 ? `Dates: ${Number(date.slice(8))}` : Number(date.slice(8))}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {overview.rows.map((row) => (
                <tr key={row.tutorProfileId}>
                  <th scope="row">
                    <Link href={`/admin/tutors/${row.tutorProfileId}`}>{row.displayName}</Link>
                    {row.submissionStatus === "DRAFT" ? " · Draft" : ""}
                    {row.submissionStatus === "NONE" ? " · Not submitted" : ""}
                  </th>
                  {overview.dates.map((date) => {
                    const marked = row.selectedDates.includes(date);
                    return (
                      <td key={date}>
                        {marked ? (row.submissionStatus === "DRAFT" ? "Draft" : "Yes") : "No"}
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : null}

      <div>
        <h2 className="list-head">Tutor availability · {formatMonthLabel(overview.month)}</h2>
        <p className="page-help">
          Monthly commitment counts available days in submitted availability against the configured
          minimum of {overview.minimumSessions} sessions per month. Being available on a day covers
          both sessions scheduled that day.
        </p>

        {overview.rows.length === 0 ? (
          <p className={`${cardClass} page-help`}>
            No tutors are active members of this academic year yet.
          </p>
        ) : (
          <ul className="row-list">
            {overview.rows.map((row) => {
              const submissionLabel =
                row.submissionStatus === "NONE"
                  ? "Not submitted"
                  : row.submissionStatus === "DRAFT"
                    ? "Draft"
                    : "Submitted";
              const submissionMeta =
                row.submissionStatus === "NONE"
                  ? "Not submitted"
                  : row.submissionStatus === "DRAFT"
                    ? `Draft saved. Not submitted. ${row.selectedCount} ${
                        row.selectedCount === 1 ? "day" : "days"
                      } selected.`
                    : `Submitted${
                        row.submittedAt ? ` ${formatBusinessDate(row.submittedAt)}` : ""
                      }. ${row.selectedCount} ${row.selectedCount === 1 ? "day" : "days"} selected.`;
              const commitmentMeta = `Commitment: ${row.commitment.selectedSessions} / ${
                overview.minimumSessions
              } available days. ${
                row.commitment.met
                  ? "Meets minimum"
                  : `Below minimum (${row.commitment.remaining} short)`
              }`;
              return (
                <li key={row.tutorProfileId}>
                  <Link href={`/admin/tutors/${row.tutorProfileId}`} className="session-row">
                    <div>
                      <strong>{row.displayName}</strong>
                      <span>
                        {submissionMeta}. {commitmentMeta}
                      </span>
                    </div>
                    <span className="mark">{submissionLabel}</span>
                  </Link>
                </li>
              );
            })}
          </ul>
        )}
      </div>

      <div>
        <h2 className="list-head">Pending availability change requests</h2>
        <p className="page-help">
          Tutor requests to change submitted availability.{" "}
          <Link
            href={ROUTES.adminChangeRequests}
            className="font-medium text-shine-royal hover:underline"
          >
            Review in Change Requests →
          </Link>
        </p>

        {pendingRequests.length === 0 ? (
          <p className={`${cardClass} page-help`}>No pending availability change requests.</p>
        ) : (
          <ul className="row-list">
            {pendingRequests.map((request) => (
              <li key={request.id}>
                <Link href={ROUTES.adminChangeRequests} className="session-row">
                  <div>
                    <strong>{request.tutorName}</strong>
                    <span>
                      {request.academicYearName} · {formatIsoDate(request.date)}
                      {request.startTime && request.endTime
                        ? ` · ${formatTimeRange(request.startTime, request.endTime)}`
                        : ""}
                      {" · "}
                      {request.requestedAvailability ? "Mark as available" : "Mark as unavailable"}
                      {" · Reason: "}
                      {request.reason}
                    </span>
                  </div>
                  <span className="mark">Waiting</span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </div>
    </section>
  );
}
