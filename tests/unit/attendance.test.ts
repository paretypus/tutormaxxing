import { describe, expect, it } from "vitest";
import { calculateTermAttendanceCompliance } from "@/src/modules/attendance/domain/attendance";
import {
  addAdminSessionNoteSchema,
  adminOverrideAttendanceSchema,
  saveTutorSessionLogSchema,
} from "@/src/modules/attendance/validation/schemas";

describe("calculateTermAttendanceCompliance", () => {
  it("rounds required attendances up using ceiling", () => {
    expect(
      calculateTermAttendanceCompliance({
        eligibleSessionCount: 12,
        attendedSessionCount: 10,
        requiredPercentage: 80,
      }),
    ).toEqual({
      eligibleSessions: 12,
      attendedSessions: 10,
      requiredAttendances: 10,
      attendancePercentage: 83,
      meetsRequirement: true,
    });

    expect(
      calculateTermAttendanceCompliance({
        eligibleSessionCount: 10,
        attendedSessionCount: 7,
        requiredPercentage: 80,
      }),
    ).toEqual({
      eligibleSessions: 10,
      attendedSessions: 7,
      requiredAttendances: 8,
      attendancePercentage: 70,
      meetsRequirement: false,
    });
  });

  it("supports a configurable required percentage", () => {
    expect(
      calculateTermAttendanceCompliance({
        eligibleSessionCount: 10,
        attendedSessionCount: 8,
        requiredPercentage: 75,
      }),
    ).toMatchObject({ requiredAttendances: 8, meetsRequirement: true });
  });

  it("handles zero eligible sessions", () => {
    expect(
      calculateTermAttendanceCompliance({
        eligibleSessionCount: 0,
        attendedSessionCount: 0,
        requiredPercentage: 80,
      }),
    ).toEqual({
      eligibleSessions: 0,
      attendedSessions: 0,
      requiredAttendances: 0,
      attendancePercentage: 0,
      meetsRequirement: true,
    });
  });
});

describe("attendance validation", () => {
  it("validates session log entries and normalizes blank notes", () => {
    const parsed = saveTutorSessionLogSchema.parse({
      sessionId: "session-1",
      entries: [
        {
          studentEnrolmentId: "enrolment-1",
          present: true,
          covered: "  Fractions ",
          progress: "   ",
          followUp: "",
          handover: undefined,
        },
      ],
    });

    expect(parsed.entries[0]).toMatchObject({
      studentEnrolmentId: "enrolment-1",
      present: true,
      covered: "Fractions",
      progress: undefined,
      followUp: undefined,
      handover: undefined,
    });
  });

  it("rejects duplicate students and empty entries", () => {
    expect(
      saveTutorSessionLogSchema.safeParse({
        sessionId: "session-1",
        entries: [
          {
            studentEnrolmentId: "enrolment-1",
            present: true,
          },
          {
            studentEnrolmentId: "enrolment-1",
            present: false,
          },
        ],
      }).success,
    ).toBe(false);

    expect(
      saveTutorSessionLogSchema.safeParse({ sessionId: "session-1", entries: [] }).success,
    ).toBe(false);
  });

  it("requires ids for admin override and content for admin notes", () => {
    expect(
      adminOverrideAttendanceSchema.safeParse({
        sessionId: "session-1",
        studentEnrolmentId: "enrolment-1",
      }).success,
    ).toBe(true);
    expect(adminOverrideAttendanceSchema.safeParse({ sessionId: "session-1" }).success).toBe(false);
    expect(
      addAdminSessionNoteSchema.safeParse({ sessionId: "session-1", content: "  Follow up " })
        .success,
    ).toBe(true);
    expect(
      addAdminSessionNoteSchema.safeParse({ sessionId: "session-1", content: "   " }).success,
    ).toBe(false);
  });
});
