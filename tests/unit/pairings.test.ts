import { describe, expect, it } from "vitest";
import {
  confirmPairingsSchema,
  confirmedAssignPairingSchema,
  removeConfirmedPairingSchema,
  saveDraftPairingsSchema,
} from "@/src/modules/pairings/validation/schemas";

describe("pairing validation", () => {
  it("accepts valid assignment lists including empty drafts", () => {
    expect(saveDraftPairingsSchema.safeParse({ sessionId: "s1", assignments: [] }).success).toBe(
      true,
    );
    expect(
      confirmPairingsSchema.safeParse({
        sessionId: "s1",
        assignments: [
          { studentEnrolmentId: "e1", tutorProfileId: "t1" },
          { studentEnrolmentId: "e2", tutorProfileId: "t1" },
        ],
      }).success,
    ).toBe(true);
  });

  it("rejects duplicate students in pairings", () => {
    const result = saveDraftPairingsSchema.safeParse({
      sessionId: "s1",
      assignments: [
        { studentEnrolmentId: "e1", tutorProfileId: "t1" },
        { studentEnrolmentId: "e1", tutorProfileId: "t2" },
      ],
    });
    expect(result.success).toBe(false);
    if (!result.success) {
      expect(result.error.issues[0]?.message).toMatch(/only be paired once/);
    }
  });

  it("requires valid ids", () => {
    expect(
      saveDraftPairingsSchema.safeParse({
        sessionId: "",
        assignments: [{ studentEnrolmentId: "", tutorProfileId: "t1" }],
      }).success,
    ).toBe(false);
  });

  it("validates confirmed-mode assign and remove inputs", () => {
    expect(
      confirmedAssignPairingSchema.safeParse({
        sessionId: "s1",
        studentEnrolmentId: "e1",
        tutorProfileId: "t1",
      }).success,
    ).toBe(true);
    expect(
      removeConfirmedPairingSchema.safeParse({ sessionId: "s1", studentEnrolmentId: "e1" }).success,
    ).toBe(true);
    expect(removeConfirmedPairingSchema.safeParse({ sessionId: "s1" }).success).toBe(false);
  });
});
