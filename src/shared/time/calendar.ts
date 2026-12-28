export const BUSINESS_TIMEZONE = "Asia/Hong_Kong";

const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const TIME_RE = /^([01]\d|2[0-3]):[0-5]\d$/;
const MONTH_RE = /^(\d{4})-(0[1-9]|1[0-2])$/;

export function isValidIsoDate(value: string): boolean {
  if (!ISO_DATE_RE.test(value)) {
    return false;
  }
  const date = new Date(`${value}T00:00:00.000Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value;
}

export function isoDateToDbDate(value: string): Date {
  if (!isValidIsoDate(value)) {
    throw new Error(`Invalid ISO date: ${value}`);
  }
  return new Date(`${value}T00:00:00.000Z`);
}

export function dbDateToIsoDate(value: Date): string {
  return value.toISOString().slice(0, 10);
}

export function isValidTimeString(value: string): boolean {
  return TIME_RE.test(value);
}

export function timeToMinutes(value: string): number {
  if (!isValidTimeString(value)) {
    throw new Error(`Invalid time: ${value}`);
  }
  const [hours, minutes] = value.split(":").map(Number);
  return (hours ?? 0) * 60 + (minutes ?? 0);
}

export function isEndTimeAfterStartTime(startTime: string, endTime: string): boolean {
  return timeToMinutes(endTime) > timeToMinutes(startTime);
}

export function formatTime12Hour(value: string): string {
  if (!isValidTimeString(value)) {
    return value;
  }
  const [hoursValue, minutes] = value.split(":");
  const hours = Number(hoursValue);
  const suffix = hours >= 12 ? "PM" : "AM";
  const displayHour = hours % 12 === 0 ? 12 : hours % 12;
  return `${displayHour}:${minutes} ${suffix}`;
}

export function formatTimeRange(startTime: string, endTime: string): string {
  return `${formatTime12Hour(startTime)} – ${formatTime12Hour(endTime)}`;
}

export function formatIsoDate(isoDate: string): string {
  if (!isValidIsoDate(isoDate)) {
    return isoDate;
  }
  return new Intl.DateTimeFormat("en-HK", {
    timeZone: "UTC",
    weekday: "short",
    day: "numeric",
    month: "short",
    year: "numeric",
  }).format(isoDateToDbDate(isoDate));
}

export function formatIsoDateRange(startDate: string, endDate: string): string {
  return `${formatIsoDate(startDate)} – ${formatIsoDate(endDate)}`;
}

export function isValidMonthString(value: string): boolean {
  return MONTH_RE.test(value);
}

export function currentMonthInBusinessTimezone(now: Date = new Date()): string {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: BUSINESS_TIMEZONE,
    year: "numeric",
    month: "2-digit",
  }).formatToParts(now);
  const year = parts.find((part) => part.type === "year")?.value;
  const month = parts.find((part) => part.type === "month")?.value;
  return `${year}-${month}`;
}

export function addMonthsToMonthString(month: string, delta: number): string {
  if (!isValidMonthString(month)) {
    throw new Error(`Invalid month: ${month}`);
  }
  const [yearValue, monthValue] = month.split("-").map(Number);
  const date = new Date(Date.UTC(yearValue ?? 1970, (monthValue ?? 1) - 1 + delta, 1));
  return `${date.getUTCFullYear()}-${String(date.getUTCMonth() + 1).padStart(2, "0")}`;
}

export function monthDateRange(month: string): { startDate: string; endDate: string } {
  if (!isValidMonthString(month)) {
    throw new Error(`Invalid month: ${month}`);
  }
  const [yearValue, monthValue] = month.split("-").map(Number);
  const first = new Date(Date.UTC(yearValue ?? 1970, (monthValue ?? 1) - 1, 1));
  const last = new Date(Date.UTC(yearValue ?? 1970, monthValue ?? 1, 0));
  return {
    startDate: first.toISOString().slice(0, 10),
    endDate: last.toISOString().slice(0, 10),
  };
}

export function formatMonthLabel(month: string): string {
  if (!isValidMonthString(month)) {
    return month;
  }
  const [yearValue, monthValue] = month.split("-").map(Number);
  const date = new Date(Date.UTC(yearValue ?? 1970, (monthValue ?? 1) - 1, 1));
  return new Intl.DateTimeFormat("en-HK", {
    timeZone: "UTC",
    month: "long",
    year: "numeric",
  }).format(date);
}

export interface CalendarDay {
  isoDate: string;
  inMonth: boolean;
}

export function buildMonthGrid(month: string): CalendarDay[][] {
  if (!isValidMonthString(month)) {
    throw new Error(`Invalid month: ${month}`);
  }
  const [yearValue, monthValue] = month.split("-").map(Number);
  const firstOfMonth = new Date(Date.UTC(yearValue ?? 1970, (monthValue ?? 1) - 1, 1));
  const startOffset = firstOfMonth.getUTCDay();
  const gridStart = new Date(
    Date.UTC(firstOfMonth.getUTCFullYear(), firstOfMonth.getUTCMonth(), 1 - startOffset),
  );

  const weeks: CalendarDay[][] = [];
  for (let weekIndex = 0; weekIndex < 6; weekIndex += 1) {
    const week: CalendarDay[] = [];
    for (let dayIndex = 0; dayIndex < 7; dayIndex += 1) {
      const date = new Date(
        Date.UTC(
          gridStart.getUTCFullYear(),
          gridStart.getUTCMonth(),
          gridStart.getUTCDate() + weekIndex * 7 + dayIndex,
        ),
      );
      const isoDate = date.toISOString().slice(0, 10);
      week.push({ isoDate, inMonth: isoDate.startsWith(month) });
    }
    weeks.push(week);
  }
  return weeks;
}

export function todayIsoDateInBusinessTimezone(now: Date = new Date()): string {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: BUSINESS_TIMEZONE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(now);
  const year = parts.find((part) => part.type === "year")?.value;
  const month = parts.find((part) => part.type === "month")?.value;
  const day = parts.find((part) => part.type === "day")?.value;
  return `${year}-${month}-${day}`;
}

export function weekdayIndexForIsoDate(isoDate: string): number {
  if (!isValidIsoDate(isoDate)) {
    throw new Error(`Invalid ISO date: ${isoDate}`);
  }
  return new Date(`${isoDate}T00:00:00.000Z`).getUTCDay();
}

export function enumerateIsoDates(startDate: string, endDate: string): string[] {
  if (!isValidIsoDate(startDate) || !isValidIsoDate(endDate) || endDate < startDate) {
    return [];
  }
  const dates: string[] = [];
  const current = isoDateToDbDate(startDate);
  const end = isoDateToDbDate(endDate);
  while (current.getTime() <= end.getTime()) {
    dates.push(current.toISOString().slice(0, 10));
    current.setUTCDate(current.getUTCDate() + 1);
  }
  return dates;
}

export function businessDateTimeToUtc(isoDate: string, time: string): Date {
  if (!isValidIsoDate(isoDate)) {
    throw new Error(`Invalid ISO date: ${isoDate}`);
  }
  if (!isValidTimeString(time)) {
    throw new Error(`Invalid time: ${time}`);
  }
  const [year, month, day] = isoDate.split("-").map(Number);
  const [hours, minutes] = time.split(":").map(Number);
  const guess = new Date(
    Date.UTC(year ?? 1970, (month ?? 1) - 1, day ?? 1, hours ?? 0, minutes ?? 0, 0, 0),
  );
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: BUSINESS_TIMEZONE,
    hourCycle: "h23",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  }).formatToParts(guess);
  const part = (type: string): number =>
    Number(parts.find((item) => item.type === type)?.value ?? 0);
  const wallClockAsUtc = Date.UTC(
    part("year"),
    part("month") - 1,
    part("day"),
    part("hour"),
    part("minute"),
    part("second"),
  );
  const offsetMs = wallClockAsUtc - guess.getTime();
  return new Date(guess.getTime() - offsetMs);
}
