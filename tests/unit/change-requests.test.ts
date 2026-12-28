import { describe, expect, it } from "vitest";
import { formatNoticeDuration } from "@/src/modules/change-requests/domain/status";
import {
  cancellationRequestSchema,
  rescheduleRequestSchema,
  reviewChangeRequestSchema,
  updateRiskFlagSchema,
} from "@/src/modules/change-requests/validation/schemas";
import { businessDateTimeToUtc } from "@/src/shared/time/calendar";

describe("businessDateTimeToUtc", () => {
  it("converts Asia/Hong_Kong local date-time to UTC", () => {
    expect(businessDateTimeToUtc("2026-10-01", "19:00").toISOString()).toBe(
      "2026-10-01T11:00:00.000Z",
    );
    expect(businessDateTimeToUtc("2026-10-01", "00:30").toISOString()).toBe(
      "2026-09-30T16:30:00.000Z",
    );
  });
});

describe("formatNoticeDuration", () => {
  it("formats minutes, hours and days", () => {
    expect(formatNoticeDuration(null)).toBe("—");
    expect(formatNoticeDuration(45)).toBe("45m");
    expect(formatNoticeDuration(60)).toBe("1h");
    expect(formatNoticeDuration(90)).toBe("1h 30m");
    expect(formatNoticeDuration(1500)).toBe("1d 1h");
  });
});

describe("change request validation", () => {
  it("validates reschedule target session selection and reason", () => {
    const valid = rescheduleRequestSchema.safeParse({
      sessionId: "session-1",
      targetSessionId: "session-2",
      reason: "Need to move",
    });
    expect(valid.success).toBe(true);

    expect(
      rescheduleRequestSchema.safeParse({
        sessionId: "session-1",
        targetSessionId: "",
        reason: "Need to move",
      }).success,
    ).toBe(false);
    expect(
      rescheduleRequestSchema.safeParse({
        sessionId: "session-1",
        targetSessionId: "session-2",
        reason: "   ",
      }).success,
    ).toBe(false);
  });

  it("requires the lead agreement checkbox for cancellations", () => {
    const missing = cancellationRequestSchema.safeParse({
      sessionId: "session-1",
      reason: "Emergency",
    });
    expect(missing.success).toBe(false);
    if (!missing.success) {
      expect(missing.error.flatten().fieldErrors.leadAgreementConfirmed?.[0]).toMatch(
        /spoken with SHINE leads/,
      );
    }

    expect(
      cancellationRequestSchema.safeParse({
        sessionId: "session-1",
        reason: "Emergency",
        leadAgreementConfirmed: false,
      }).success,
    ).toBe(false);

    const valid = cancellationRequestSchema.safeParse({
      sessionId: "session-1",
      reason: "Emergency",
      leadAgreementConfirmed: "on",
    });
    expect(valid.success).toBe(true);
    if (valid.success) {
      expect(valid.data.leadAgreementConfirmed).toBe(true);
    }
  });

  it("validates review and risk flag updates", () => {
    expect(
      reviewChangeRequestSchema.safeParse({
        requestId: "request-1",
        decision: "APPROVE",
        adminNote: "OK",
      }).success,
    ).toBe(true);
    expect(
      reviewChangeRequestSchema.safeParse({
        requestId: "request-1",
        decision: "MAYBE",
      }).success,
    ).toBe(false);
    expect(updateRiskFlagSchema.safeParse({ flagId: "flag-1", status: "RESOLVED" }).success).toBe(
      true,
    );
    expect(updateRiskFlagSchema.safeParse({ flagId: "flag-1", status: "OPEN" }).success).toBe(
      false,
    );
  });
});
