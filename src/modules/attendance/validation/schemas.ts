import { z } from "zod";

const emptyToUndefined = (value: unknown): unknown => {
  if (typeof value === "string") {
    return value.trim() === "" ? undefined : value;
  }
  return value === undefined || value === null ? undefined : value;
};

const noteFieldSchema = z.preprocess(
  emptyToUndefined,
  z.string().trim().max(4000, "Note must be at most 4000 characters").optional(),
);

export const sessionLogEntrySchema = z.object({
  studentEnrolmentId: z.string().min(1),
  present: z.boolean(),
  covered: noteFieldSchema,
  progress: noteFieldSchema,
  followUp: noteFieldSchema,
  handover: noteFieldSchema,
});

export type SessionLogEntryInput = z.input<typeof sessionLogEntrySchema>;

export const saveTutorSessionLogSchema = z
  .object({
    sessionId: z.string().min(1),
    entries: z
      .array(sessionLogEntrySchema)
      .min(1, "Add at least one student log")
      .max(200, "Too many student logs"),
  })
  .superRefine((data, context) => {
    const seen = new Set<string>();
    for (const [index, entry] of data.entries.entries()) {
      if (seen.has(entry.studentEnrolmentId)) {
        context.addIssue({
          code: z.ZodIssueCode.custom,
          path: ["entries", index, "studentEnrolmentId"],
          message: "Only one log entry per student is allowed",
        });
      }
      seen.add(entry.studentEnrolmentId);
    }
  });

export type SaveTutorSessionLogInput = z.input<typeof saveTutorSessionLogSchema>;

export const adminOverrideAttendanceSchema = z.object({
  sessionId: z.string().min(1),
  studentEnrolmentId: z.string().min(1),
});

export type AdminOverrideAttendanceInput = z.input<typeof adminOverrideAttendanceSchema>;

export const addAdminSessionNoteSchema = z.object({
  sessionId: z.string().min(1),
  content: z
    .string()
    .trim()
    .min(1, "Note is required")
    .max(2000, "Note must be at most 2000 characters"),
});

export type AddAdminSessionNoteInput = z.input<typeof addAdminSessionNoteSchema>;
