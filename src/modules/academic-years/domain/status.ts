export const ACADEMIC_YEAR_STATUSES = ["DRAFT", "ACTIVE", "ARCHIVED"] as const;

export type AcademicYearStatus = (typeof ACADEMIC_YEAR_STATUSES)[number];

export const ACADEMIC_YEAR_STATUS_LABELS: Record<AcademicYearStatus, string> = {
  DRAFT: "Draft",
  ACTIVE: "Active",
  ARCHIVED: "Archived",
};

export const MEMBERSHIP_STATUSES = ["ACTIVE", "INACTIVE"] as const;

export type MembershipStatus = (typeof MEMBERSHIP_STATUSES)[number];

export const DEFAULT_YEAR_SETTINGS = {
  sessionDefaultCapacity: 7,
  tutorMinSessionsPerMonth: 2,
  studentMinSessions: 2,
  attendanceRequiredPercentage: 80,
} as const;
