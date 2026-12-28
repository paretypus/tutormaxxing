import { z } from "zod";
const emptyToUndefined = (value: unknown): unknown =>
  value === "" || value === undefined || value === null ? undefined : value;

const reasonSchema = z
  .string()
  .trim()
  .min(1, "Reason is required")
  .max(500, "Reason must be at most 500 characters");

const booleanFromForm = z.preprocess(
  (value) => value === true || value === "true" || value === "on" || value === "1",
  z.boolean(),
);

export const rescheduleRequestSchema = z.object({
  sessionId: z.string().min(1),
  targetSessionId: z.string().min(1, "Select a session to reschedule to"),
  reason: reasonSchema,
});

export type RescheduleRequestInput = z.input<typeof rescheduleRequestSchema>;

export const cancellationRequestSchema = z
  .object({
    sessionId: z.string().min(1),
    reason: reasonSchema,
    leadAgreementConfirmed: booleanFromForm,
  })
  .superRefine((data, context) => {
    if (!data.leadAgreementConfirmed) {
      context.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["leadAgreementConfirmed"],
        message: "You must confirm you have spoken with SHINE leads and obtained their agreement",
      });
    }
  });

export type CancellationRequestInput = z.input<typeof cancellationRequestSchema>;

export const reviewChangeRequestSchema = z.object({
  requestId: z.string().min(1),
  decision: z.enum(["APPROVE", "REJECT"]),
  adminNote: z.preprocess(
    emptyToUndefined,
    z.string().trim().max(2000, "Admin note must be at most 2000 characters").optional(),
  ),
});

export type ReviewChangeRequestInput = z.input<typeof reviewChangeRequestSchema>;

export const updateRiskFlagSchema = z.object({
  flagId: z.string().min(1),
  status: z.enum(["REVIEWED", "RESOLVED"]),
});

export type UpdateRiskFlagInput = z.input<typeof updateRiskFlagSchema>;
