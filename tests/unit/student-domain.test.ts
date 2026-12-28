import { describe, expect, it } from "vitest";
import {
  evaluateStudentStatusOnConfirmedAttendance,
  type StudentStatus,
} from "@/src/modules/students/domain/profile";

function evaluate(
  currentStatus: StudentStatus,
  confirmedAttendances: number,
  studentMinSessions: number,
) {
  return evaluateStudentStatusOnConfirmedAttendance({
    currentStatus,
    confirmedAttendances,
    studentMinSessions,
  });
}

describe("evaluateStudentStatusOnConfirmedAttendance", () => {
  it("keeps Trial below the configured threshold", () => {
    expect(evaluate("TRIAL", 0, 2)).toBe("TRIAL");
    expect(evaluate("TRIAL", 1, 2)).toBe("TRIAL");
  });

  it("activates Trial at or above the configured threshold", () => {
    expect(evaluate("TRIAL", 2, 2)).toBe("ACTIVE");
    expect(evaluate("TRIAL", 5, 2)).toBe("ACTIVE");
    expect(evaluate("TRIAL", 2, 3)).toBe("TRIAL");
    expect(evaluate("TRIAL", 3, 3)).toBe("ACTIVE");
  });

  it("does not auto-activate when the threshold is zero", () => {
    expect(evaluate("TRIAL", 0, 0)).toBe("TRIAL");
    expect(evaluate("TRIAL", 2, 0)).toBe("TRIAL");
  });

  it("never changes Active or Discontinued statuses", () => {
    expect(evaluate("ACTIVE", 0, 2)).toBe("ACTIVE");
    expect(evaluate("DISCONTINUED", 5, 2)).toBe("DISCONTINUED");
  });
});
