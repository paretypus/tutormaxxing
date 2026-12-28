import type { Metadata } from "next";
import Link from "next/link";
import {
  cardClass,
  inputClass,
  labelClass,
  primaryButtonClass,
  secondaryButtonClass,
} from "@/components/forms/styles";
import { SessionStatusBadge } from "@/components/sessions/status-badge";
import { listAcademicYears } from "@/src/modules/academic-years";
import {
  listSessions,
  parseSessionFilters,
  SESSION_STATUSES,
  SESSION_STATUS_LABELS,
  type SessionFilters,
  type SessionView,
} from "@/src/modules/sessions";
import { requireRoleForPage } from "@/src/shared/auth/page-guards";
import { ROUTES } from "@/src/shared/navigation/routes";
import {
  addMonthsToMonthString,
  buildMonthGrid,
  currentMonthInBusinessTimezone,
  formatIsoDate,
  formatMonthLabel,
  formatTime12Hour,
  formatTimeRange,
  isValidMonthString,
  monthDateRange,
} from "@/src/shared/time/calendar";

export const metadata: Metadata = {
  title: "Sessions",
};

type SearchParams = Record<string, string | string[] | undefined>;

function firstValue(value: string | string[] | undefined): string | undefined {
  return Array.isArray(value) ? value[0] : value;
}

function buildQuery(current: SearchParams, overrides: Record<string, string | undefined>): string {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(current)) {
    const first = firstValue(value);
    if (first) {
      params.set(key, first);
    }
  }
  for (const [key, value] of Object.entries(overrides)) {
    if (value === undefined) {
      params.delete(key);
    } else {
      params.set(key, value);
    }
  }
  const query = params.toString();
  return query ? `?${query}` : "";
}

function groupByDate(sessions: SessionView[]): [string, SessionView[]][] {
  const groups = new Map<string, SessionView[]>();
  for (const session of sessions) {
    const existing = groups.get(session.date);
    if (existing) {
      existing.push(session);
    } else {
      groups.set(session.date, [session]);
    }
  }
  return Array.from(groups.entries());
}

function SessionCard({ session }: { session: SessionView }) {
  return (
    <Link
      href={`/admin/sessions/${session.id}`}
      className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-shine-sky bg-white px-4 py-3 shadow-sm transition hover:border-shine-royal"
    >
      <div>
        <p className="text-sm font-semibold text-shine-charcoal">
          {formatTimeRange(session.startTime, session.endTime)}
        </p>
        <p className="text-xs text-shine-charcoal/60">
          {session.academicYearName}
          {session.termName ? ` · ${session.termName}` : ""} · Capacity {session.capacity}
        </p>
      </div>
      <SessionStatusBadge status={session.status} />
    </Link>
  );
}

export default async function AdminSessionsPage({
  searchParams,
}: {
  searchParams: Promise<SearchParams>;
}) {
  const params = await searchParams;
  const actor = await requireRoleForPage("ADMIN");

  const view = firstValue(params.view) === "calendar" ? "calendar" : "list";
  const rawMonth = firstValue(params.month);
  const month =
    rawMonth && isValidMonthString(rawMonth) ? rawMonth : currentMonthInBusinessTimezone();
  const filters: SessionFilters = parseSessionFilters(params);
  const years = await listAcademicYears(actor);

  let sessions: SessionView[];
  if (view === "calendar") {
    const range = monthDateRange(month);
    sessions = await listSessions(actor, {
      academicYearId: filters.academicYearId,
      status: filters.status,
      fromDate: range.startDate,
      toDate: range.endDate,
    });
  } else {
    sessions = await listSessions(actor, params);
  }

  const listHref = buildQuery(params, { view: undefined, month: undefined });
  const calendarHref = buildQuery(params, { view: "calendar", month });

  return (
    <section className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-shine-royal">Sessions</h1>
          <p className="mt-1 text-sm text-shine-charcoal/70">
            Sessions use explicit dates, times and capacities — no fixed weekday schedule.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link href={ROUTES.adminSessionsBulk} className={secondaryButtonClass}>
            Create multiple sessions
          </Link>
          <Link href={ROUTES.adminSessionsNew} className={primaryButtonClass}>
            Create session
          </Link>
        </div>
      </div>

      <div className="flex items-center gap-2" role="group" aria-label="Session view">
        <Link
          href={listHref || ROUTES.adminSessions}
          aria-current={view === "list" ? "page" : undefined}
          className={
            view === "list"
              ? "rounded-lg bg-shine-royal px-3 py-1.5 text-sm font-semibold text-white"
              : "rounded-lg border border-shine-charcoal/20 px-3 py-1.5 text-sm font-medium text-shine-charcoal hover:bg-shine-mist"
          }
        >
          List
        </Link>
        <Link
          href={calendarHref}
          aria-current={view === "calendar" ? "page" : undefined}
          className={
            view === "calendar"
              ? "rounded-lg bg-shine-royal px-3 py-1.5 text-sm font-semibold text-white"
              : "rounded-lg border border-shine-charcoal/20 px-3 py-1.5 text-sm font-medium text-shine-charcoal hover:bg-shine-mist"
          }
        >
          Calendar
        </Link>
      </div>

      <form method="get" className={`grid gap-3 sm:grid-cols-2 lg:grid-cols-5 ${cardClass}`}>
        <input type="hidden" name="view" value={view} />
        {view === "calendar" ? <input type="hidden" name="month" value={month} /> : null}

        <div className="space-y-1.5">
          <label htmlFor="filter-year" className={labelClass}>
            Academic year
          </label>
          <select
            id="filter-year"
            name="academicYearId"
            defaultValue={filters.academicYearId ?? ""}
            className={inputClass}
          >
            <option value="">All years</option>
            {years.map((year) => (
              <option key={year.id} value={year.id}>
                {year.name}
              </option>
            ))}
          </select>
        </div>

        <div className="space-y-1.5">
          <label htmlFor="filter-status" className={labelClass}>
            Status
          </label>
          <select
            id="filter-status"
            name="status"
            defaultValue={filters.status ?? ""}
            className={inputClass}
          >
            <option value="">All statuses</option>
            {SESSION_STATUSES.map((code) => (
              <option key={code} value={code}>
                {SESSION_STATUS_LABELS[code]}
              </option>
            ))}
          </select>
        </div>

        {view === "list" ? (
          <>
            <div className="space-y-1.5">
              <label htmlFor="filter-from" className={labelClass}>
                From date
              </label>
              <input
                id="filter-from"
                name="fromDate"
                type="date"
                defaultValue={filters.fromDate ?? ""}
                className={inputClass}
              />
            </div>
            <div className="space-y-1.5">
              <label htmlFor="filter-to" className={labelClass}>
                To date
              </label>
              <input
                id="filter-to"
                name="toDate"
                type="date"
                defaultValue={filters.toDate ?? ""}
                className={inputClass}
              />
            </div>
          </>
        ) : null}

        <div className="flex items-end gap-2">
          <button type="submit" className={primaryButtonClass}>
            Apply filters
          </button>
          <Link
            href={view === "calendar" ? calendarHref : ROUTES.adminSessions}
            className="px-2 py-2.5 text-sm font-medium text-shine-royal hover:underline"
          >
            Reset
          </Link>
        </div>
      </form>

      {view === "calendar" ? (
        <div className={`space-y-4 ${cardClass}`}>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <Link
              href={buildQuery(params, {
                view: "calendar",
                month: addMonthsToMonthString(month, -1),
              })}
              className="rounded-lg border border-shine-charcoal/20 px-3 py-1.5 text-sm font-medium hover:bg-shine-mist"
            >
              ← Previous month
            </Link>
            <h2 className="text-base font-semibold text-shine-charcoal">
              {formatMonthLabel(month)}
            </h2>
            <Link
              href={buildQuery(params, {
                view: "calendar",
                month: addMonthsToMonthString(month, 1),
              })}
              className="rounded-lg border border-shine-charcoal/20 px-3 py-1.5 text-sm font-medium hover:bg-shine-mist"
            >
              Next month →
            </Link>
          </div>

          <div className="grid grid-cols-7 gap-1 text-center text-xs font-medium text-shine-charcoal/70">
            {["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].map((day) => (
              <div key={day} className="py-1">
                {day}
              </div>
            ))}
          </div>

          <div className="grid grid-cols-7 gap-1">
            {buildMonthGrid(month)
              .flat()
              .map((day) => {
                const daySessions = sessions.filter((session) => session.date === day.isoDate);
                return (
                  <div
                    key={day.isoDate}
                    className={`min-h-20 rounded-lg border p-1 ${
                      day.inMonth
                        ? "border-shine-sky bg-white"
                        : "border-transparent bg-shine-mist/40"
                    }`}
                  >
                    <p
                      className={`text-xs ${
                        day.inMonth ? "font-medium text-shine-charcoal" : "text-shine-charcoal/40"
                      }`}
                    >
                      {Number(day.isoDate.slice(8))}
                    </p>
                    <div className="mt-1 space-y-0.5">
                      {daySessions.map((session) => (
                        <Link
                          key={session.id}
                          href={`/admin/sessions/${session.id}`}
                          title={`${formatTimeRange(session.startTime, session.endTime)} — ${session.academicYearName}`}
                          className="block truncate rounded bg-shine-sky px-1 py-0.5 text-[10px] font-medium text-shine-royal hover:bg-shine-yellow"
                        >
                          {formatTime12Hour(session.startTime)}
                        </Link>
                      ))}
                    </div>
                  </div>
                );
              })}
          </div>
        </div>
      ) : sessions.length === 0 ? (
        <div className={`${cardClass} space-y-2`}>
          <p className="text-sm text-shine-charcoal/70">No sessions match the current filters.</p>
          <Link
            href={ROUTES.adminSessionsNew}
            className="text-sm font-medium text-shine-royal hover:underline"
          >
            Create a session
          </Link>
        </div>
      ) : (
        <div className="space-y-5">
          {groupByDate(sessions).map(([date, dateSessions]) => (
            <div key={date}>
              <h2 className="text-sm font-semibold text-shine-charcoal">{formatIsoDate(date)}</h2>
              <ul className="mt-2 space-y-2">
                {dateSessions.map((session) => (
                  <li key={session.id}>
                    <SessionCard session={session} />
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
