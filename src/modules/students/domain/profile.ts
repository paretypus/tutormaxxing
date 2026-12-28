export const ENGLISH_LEVELS = ["BASIC", "FUNCTIONAL_ENGLISH", "EMI"] as const;

export type EnglishLevel = (typeof ENGLISH_LEVELS)[number];

export const ENGLISH_LEVEL_LABELS: Record<EnglishLevel, string> = {
  BASIC: "Basic",
  FUNCTIONAL_ENGLISH: "Functional English",
  EMI: "English-medium Classes (EMI)",
};

export const STUDENT_STATUSES = ["TRIAL", "ACTIVE", "DISCONTINUED"] as const;

export type StudentStatus = (typeof STUDENT_STATUSES)[number];

export const STUDENT_STATUS_LABELS: Record<StudentStatus, string> = {
  TRIAL: "Trial",
  ACTIVE: "Active",
  DISCONTINUED: "Discontinued",
};

export interface StudentActivationInput {
  currentStatus: StudentStatus;
  confirmedAttendances: number;
  studentMinSessions: number;
}

export function evaluateStudentStatusOnConfirmedAttendance(
  input: StudentActivationInput,
): StudentStatus {
  const { currentStatus, confirmedAttendances, studentMinSessions } = input;

  if (currentStatus !== "TRIAL") {
    return currentStatus;
  }

  if (studentMinSessions <= 0) {
    return currentStatus;
  }

  return confirmedAttendances >= studentMinSessions ? "ACTIVE" : currentStatus;
}
