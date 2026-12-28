import { describe, expect, it } from "vitest";
import {
  addMonthsToMonthString,
  buildMonthGrid,
  currentMonthInBusinessTimezone,
  formatIsoDate,
  formatIsoDateRange,
  formatMonthLabel,
  formatTimeRange,
  isEndTimeAfterStartTime,
  isValidIsoDate,
  isValidMonthString,
  isValidTimeString,
  monthDateRange,
  todayIsoDateInBusinessTimezone,
} from "@/src/shared/time/calendar";

describe("ISO date helpers", () => {
  it("validates calendar dates strictly", () => {
    expect(isValidIsoDate("2026-01-15")).toBe(true);
    expect(isValidIsoDate("2024-02-29")).toBe(true);
    expect(isValidIsoDate("2026-02-29")).toBe(false);
    expect(isValidIsoDate("2026-2-3")).toBe(false);
    expect(isValidIsoDate("2026-13-01")).toBe(false);
    expect(isValidIsoDate("not-a-date")).toBe(false);
  });

  it("formats dates without timezone drift", () => {
    expect(formatIsoDate("2026-01-15")).toBe("Thu, 15 Jan 2026");
    expect(formatIsoDateRange("2026-01-01", "2026-12-31")).toBe(
      "Thu, 1 Jan 2026 – Thu, 31 Dec 2026",
    );
  });
});

describe("time helpers", () => {
  it("validates and compares times", () => {
    expect(isValidTimeString("19:00")).toBe(true);
    expect(isValidTimeString("00:00")).toBe(true);
    expect(isValidTimeString("23:59")).toBe(true);
    expect(isValidTimeString("24:00")).toBe(false);
    expect(isValidTimeString("7:00")).toBe(false);

    expect(isEndTimeAfterStartTime("19:00", "21:00")).toBe(true);
    expect(isEndTimeAfterStartTime("19:00", "19:00")).toBe(false);
    expect(isEndTimeAfterStartTime("21:00", "19:00")).toBe(false);
  });

  it("formats 12-hour time ranges", () => {
    expect(formatTimeRange("19:00", "21:00")).toBe("7:00 PM – 9:00 PM");
    expect(formatTimeRange("00:00", "12:30")).toBe("12:00 AM – 12:30 PM");
    expect(formatTimeRange("09:05", "10:00")).toBe("9:05 AM – 10:00 AM");
  });
});

describe("month and calendar helpers", () => {
  it("validates month strings", () => {
    expect(isValidMonthString("2026-01")).toBe(true);
    expect(isValidMonthString("2026-12")).toBe(true);
    expect(isValidMonthString("2026-13")).toBe(false);
    expect(isValidMonthString("2026-1")).toBe(false);
  });

  it("computes the current month and date in Asia/Hong_Kong", () => {
    expect(currentMonthInBusinessTimezone(new Date("2026-01-31T15:59:00.000Z"))).toBe("2026-01");
    expect(currentMonthInBusinessTimezone(new Date("2026-01-31T16:30:00.000Z"))).toBe("2026-02");
    expect(todayIsoDateInBusinessTimezone(new Date("2026-01-31T16:30:00.000Z"))).toBe("2026-02-01");
  });

  it("adds and subtracts months across year boundaries", () => {
    expect(addMonthsToMonthString("2025-12", 1)).toBe("2026-01");
    expect(addMonthsToMonthString("2026-01", -1)).toBe("2025-12");
    expect(addMonthsToMonthString("2026-01", 12)).toBe("2027-01");
  });

  it("computes month date ranges including leap years", () => {
    expect(monthDateRange("2026-01")).toEqual({ startDate: "2026-01-01", endDate: "2026-01-31" });
    expect(monthDateRange("2024-02")).toEqual({ startDate: "2024-02-01", endDate: "2024-02-29" });
    expect(monthDateRange("2026-02")).toEqual({ startDate: "2026-02-01", endDate: "2026-02-28" });
  });

  it("builds a Sunday-first 6-week calendar grid", () => {
    const weeks = buildMonthGrid("2026-01");

    expect(weeks).toHaveLength(6);
    expect(weeks.every((week) => week.length === 7)).toBe(true);
    expect(weeks[0]?.[0]).toEqual({ isoDate: "2025-12-28", inMonth: false });
    expect(weeks[0]?.[4]).toEqual({ isoDate: "2026-01-01", inMonth: true });
    expect(weeks[5]?.[6]).toEqual({ isoDate: "2026-02-07", inMonth: false });
    expect(weeks.flat().filter((day) => day.inMonth)).toHaveLength(31);
  });

  it("formats month labels", () => {
    expect(formatMonthLabel("2026-01")).toBe("January 2026");
  });
});
