export const ATTENDANCE_STATUSES = ["PRESENT", "ABSENT"] as const;

export type AttendanceStatus = (typeof ATTENDANCE_STATUSES)[number];

export const ATTENDANCE_STATUS_LABELS: Record<AttendanceStatus, string> = {
  PRESENT: "Present",
  ABSENT: "Absent",
};

export const ATTENDANCE_SOURCES = ["TUTOR", "ADMIN"] as const;

export type AttendanceSource = (typeof ATTENDANCE_SOURCES)[number];

export const ATTENDANCE_SOURCE_LABELS: Record<AttendanceSource, string> = {
  TUTOR: "Recorded by tutor",
  ADMIN: "Admin override",
};

export interface ComplianceInput {
  eligibleSessionCount: number;
  attendedSessionCount: number;
  requiredPercentage: number;
}

export interface TermCompliance {
  eligibleSessions: number;
  attendedSessions: number;
  requiredAttendances: number;
  attendancePercentage: number;
  meetsRequirement: boolean;
}

export function calculateTermAttendanceCompliance(input: ComplianceInput): TermCompliance {
  const eligibleSessions = Math.max(0, Math.trunc(input.eligibleSessionCount));
  const attendedSessions = Math.max(0, Math.trunc(input.attendedSessionCount));
  const requiredPercentage = input.requiredPercentage;

  if (eligibleSessions === 0) {
    return {
      eligibleSessions: 0,
      attendedSessions: 0,
      requiredAttendances: 0,
      attendancePercentage: 0,
      meetsRequirement: true,
    };
  }

  const requiredAttendances = Math.ceil((eligibleSessions * requiredPercentage) / 100);
  const attendancePercentage = Math.round((attendedSessions / eligibleSessions) * 100);

  return {
    eligibleSessions,
    attendedSessions,
    requiredAttendances,
    attendancePercentage,
    meetsRequirement: attendedSessions >= requiredAttendances,
  };
}
