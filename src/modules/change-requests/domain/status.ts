export const CHANGE_REQUEST_TYPES = ["AVAILABILITY_CHANGE", "RESCHEDULE", "CANCELLATION"] as const;

export type ChangeRequestType = (typeof CHANGE_REQUEST_TYPES)[number];

export const CHANGE_REQUEST_TYPE_LABELS: Record<ChangeRequestType, string> = {
  AVAILABILITY_CHANGE: "Availability change",
  RESCHEDULE: "Reschedule",
  CANCELLATION: "Cancellation",
};

export const CHANGE_REQUEST_STATUSES = ["PENDING", "APPROVED", "REJECTED", "WITHDRAWN"] as const;

export type ChangeRequestStatus = (typeof CHANGE_REQUEST_STATUSES)[number];

export const CHANGE_REQUEST_STATUS_LABELS: Record<ChangeRequestStatus, string> = {
  PENDING: "Pending",
  APPROVED: "Approved",
  REJECTED: "Rejected",
  WITHDRAWN: "Withdrawn",
};

export const RISK_FLAG_STATUSES = ["OPEN", "REVIEWED", "RESOLVED"] as const;

export type RiskFlagStatus = (typeof RISK_FLAG_STATUSES)[number];

export const RISK_FLAG_STATUS_LABELS: Record<RiskFlagStatus, string> = {
  OPEN: "Open",
  REVIEWED: "Reviewed",
  RESOLVED: "Resolved",
};

export const RISK_RULE_LABELS: Record<string, string> = {
  SHORT_NOTICE: "Short notice",
  REPEATED_RESCHEDULING: "Repeated changes",
  SCHEDULING_CONFLICT: "Scheduling conflict",
};

export function formatNoticeDuration(minutes: number | null): string {
  if (minutes === null) {
    return "—";
  }
  if (minutes < 60) {
    return `${minutes}m`;
  }
  const totalHours = Math.floor(minutes / 60);
  const remainingMinutes = minutes % 60;
  const days = Math.floor(totalHours / 24);
  const hours = totalHours % 24;
  if (days > 0) {
    return `${days}d ${hours}h`;
  }
  return remainingMinutes > 0 ? `${hours}h ${remainingMinutes}m` : `${hours}h`;
}
