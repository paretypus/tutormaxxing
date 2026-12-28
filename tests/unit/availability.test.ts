import { describe, expect, it } from "vitest";
import { evaluateTutorCommitment } from "@/src/modules/availability/domain/commitment";
import {
  requestAvailabilityChangeSchema,
  saveAvailabilitySchema,
} from "@/src/modules/availability/validation/schemas";

describe("evaluateTutorCommitment", () => {
  it("reports progress against the configured minimum", () => {
    expect(evaluateTutorCommitment(0, 2)).toEqual({
      selectedSessions: 0,
      minimumSessions: 2,
      met: false,
      remaining: 2,
    });
    expect(evaluateTutorCommitment(1, 2)).toEqual({
      selectedSessions: 1,
      minimumSessions: 2,
      met: false,
      remaining: 1,
    });
    expect(evaluateTutorCommitment(2, 2)).toEqual({
      selectedSessions: 2,
      minimumSessions: 2,
      met: true,
      remaining: 0,
    });
    expect(evaluateTutorCommitment(3, 2)).toEqual({
      selectedSessions: 3,
      minimumSessions: 2,
      met: true,
      remaining: 0,
    });
  });

  it("treats a zero minimum as met", () => {
    expect(evaluateTutorCommitment(0, 0).met).toBe(true);
  });
});

describe("availability validation", () => {
  it("defaults intent to draft and deduplicates dates", () => {
    const parsed = saveAvailabilitySchema.parse({
      academicYearId: "year-1",
      month: "2026-10",
      dates: ["2026-10-01", "2026-10-08", "2026-10-01"],
    });
    expect(parsed.intent).toBe("draft");
    expect(parsed.dates).toEqual(["2026-10-01", "2026-10-08"]);
  });

  it("rejects invalid months, dates and intents", () => {
    expect(
      saveAvailabilitySchema.safeParse({
        academicYearId: "year-1",
        month: "2026-13",
        dates: [],
      }).success,
    ).toBe(false);
    expect(
      saveAvailabilitySchema.safeParse({
        academicYearId: "year-1",
        month: "2026-10",
        dates: ["2026-10-32"],
      }).success,
    ).toBe(false);
    expect(
      saveAvailabilitySchema.safeParse({
        academicYearId: "year-1",
        month: "2026-10",
        intent: "publish",
        dates: [],
      }).success,
    ).toBe(false);
  });

  it("parses change request form values and requires a reason", () => {
    expect(
      requestAvailabilityChangeSchema.parse({
        academicYearId: "year-1",
        date: "2026-10-01",
        requestedAvailability: "false",
        leadAgreementConfirmed: "on",
        reason: "  Exam clash ",
      }),
    ).toEqual({
      academicYearId: "year-1",
      date: "2026-10-01",
      requestedAvailability: false,
      leadAgreementConfirmed: true,
      reason: "Exam clash",
    });

    expect(
      requestAvailabilityChangeSchema.safeParse({
        academicYearId: "year-1",
        date: "2026-10-01",
        requestedAvailability: "false",
        reason: "Missing confirmation",
      }).success,
    ).toBe(false);

    expect(
      requestAvailabilityChangeSchema.safeParse({
        academicYearId: "year-1",
        date: "2026-10-01",
        requestedAvailability: "true",
        reason: "Available again",
      }).success,
    ).toBe(true);

    expect(
      requestAvailabilityChangeSchema.safeParse({
        academicYearId: "year-1",
        date: "2026-10-01",
        requestedAvailability: "true",
        reason: "  ",
      }).success,
    ).toBe(false);

    expect(
      requestAvailabilityChangeSchema.safeParse({
        academicYearId: "year-1",
        date: "not-a-date",
        requestedAvailability: "maybe",
        reason: "Reason",
      }).success,
    ).toBe(false);
  });
});
