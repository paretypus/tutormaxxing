import { BUSINESS_TIMEZONE } from "./calendar";

export function formatBusinessDate(date: Date): string {
  return new Intl.DateTimeFormat("en-HK", {
    timeZone: BUSINESS_TIMEZONE,
    year: "numeric",
    month: "short",
    day: "numeric",
  }).format(date);
}
