import { z } from "zod";

export const assignmentInputSchema = z.object({
  studentEnrolmentId: z.string().min(1),
  tutorProfileId: z.string().min(1),
});

export type PairingAssignmentInput = z.infer<typeof assignmentInputSchema>;

const pairingsSchema = z
  .object({
    sessionId: z.string().min(1),
    assignments: z.array(assignmentInputSchema).max(500, "Too many pairings"),
  })
  .superRefine((data, context) => {
    const seen = new Set<string>();
    for (const [index, assignment] of data.assignments.entries()) {
      if (seen.has(assignment.studentEnrolmentId)) {
        context.addIssue({
          code: z.ZodIssueCode.custom,
          path: ["assignments", index, "studentEnrolmentId"],
          message: "A student can only be paired once per session",
        });
      }
      seen.add(assignment.studentEnrolmentId);
    }
  });

export const saveDraftPairingsSchema = pairingsSchema;
export const confirmPairingsSchema = pairingsSchema;

export type SaveDraftPairingsInput = z.input<typeof saveDraftPairingsSchema>;
export type ConfirmPairingsInput = z.input<typeof confirmPairingsSchema>;

export const confirmedAssignPairingSchema = z.object({
  sessionId: z.string().min(1),
  studentEnrolmentId: z.string().min(1),
  tutorProfileId: z.string().min(1),
});

export type ConfirmedAssignPairingInput = z.input<typeof confirmedAssignPairingSchema>;

export const removeConfirmedPairingSchema = z.object({
  sessionId: z.string().min(1),
  studentEnrolmentId: z.string().min(1),
});

export type RemoveConfirmedPairingInput = z.input<typeof removeConfirmedPairingSchema>;
