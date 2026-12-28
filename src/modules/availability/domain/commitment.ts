export interface CommitmentSummary {
  selectedSessions: number;
  minimumSessions: number;
  met: boolean;
  remaining: number;
}

export function evaluateTutorCommitment(
  selectedSessions: number,
  minimumSessions: number,
): CommitmentSummary {
  const met = minimumSessions <= 0 ? true : selectedSessions >= minimumSessions;
  return {
    selectedSessions,
    minimumSessions,
    met,
    remaining: Math.max(minimumSessions - selectedSessions, 0),
  };
}
