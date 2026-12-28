export const SESSION_ASSIGNMENT_STATUSES = ["DRAFT", "CONFIRMED", "REMOVED"] as const;

export type SessionAssignmentStatus = (typeof SESSION_ASSIGNMENT_STATUSES)[number];

export const ASSIGNMENT_HISTORY_ACTIONS = ["CONFIRMED", "ASSIGNED", "REMOVED"] as const;

export type AssignmentHistoryAction = (typeof ASSIGNMENT_HISTORY_ACTIONS)[number];
