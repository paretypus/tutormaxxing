import { describe, expect, it } from "vitest";
import { createSessionsBulkSchema } from "@/src/modules/sessions/validation/schemas";
import { enumerateIsoDates, weekdayIndexForIsoDate } from "@/src/shared/time/calendar";

describe("date range helpers", () => {
  it("enumerates inclusive ISO date ranges", () => {
    expect(enumerateIsoDates("2026-10-01", "2026-10-05")).toEqual([
      "2026-10-01",
      "2026-10-02",
      "2026-10-03",
      "2026-10-04",
      "2026-10-05",
    ]);
    expect(enumerateIsoDates("2026-10-05", "2026-10-01")).toEqual([]);
    expect(enumerateIsoDates("not-a-date", "2026-10-01")).toEqual([]);
  });

  it("returns UTC weekday indexes", () => {
    expect(weekdayIndexForIsoDate("2026-10-01")).toBe(4);
    expect(weekdayIndexForIsoDate("2026-10-04")).toBe(0);
  });
});

describe("createSessionsBulkSchema", () => {
  const base = {
    academicYearId: "year-1",
    classId: "class-1",
    termId: "",
    startDate: "2026-10-01",
    endDate: "2026-10-31",
    weekdays: ["4"],
    timeSlots: [{ startTime: "19:00", endTime: "21:00" }],
    capacity: "",
    status: "PLANNED",
  };

  it("parses form strings and applies defaults", () => {
    const parsed = createSessionsBulkSchema.parse({
      ...base,
      weekdays: ["4", "4", "6"],
    });
    expect(parsed.weekdays).toEqual([4, 6]);
    expect(parsed.termId).toBeNull();
    expect(parsed.capacity).toBeUndefined();
    expect(parsed.status).toBe("PLANNED");
  });

  it("requires weekdays, time slots and ordered dates", () => {
    expect(createSessionsBulkSchema.safeParse({ ...base, weekdays: [] }).success).toBe(false);
    expect(createSessionsBulkSchema.safeParse({ ...base, timeSlots: [] }).success).toBe(false);
    expect(createSessionsBulkSchema.safeParse({ ...base, endDate: "2026-09-30" }).success).toBe(
      false,
    );
    expect(
      createSessionsBulkSchema.safeParse({
        ...base,
        timeSlots: [
          { startTime: "19:00", endTime: "21:00" },
          { startTime: "19:00", endTime: "18:00" },
        ],
      }).success,
    ).toBe(false);
  });

  it("limits and validates time slots and capacity", () => {
    const sixSlots = Array.from({ length: 6 }, () => ({
      startTime: "19:00",
      endTime: "21:00",
    }));
    expect(createSessionsBulkSchema.safeParse({ ...base, timeSlots: sixSlots }).success).toBe(
      false,
    );
    expect(createSessionsBulkSchema.safeParse({ ...base, capacity: "0" }).success).toBe(false);
    expect(createSessionsBulkSchema.safeParse({ ...base, capacity: "5" }).success).toBe(true);
  });
});
