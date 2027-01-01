import { z } from "zod";
import {
  isEndTimeAfterStartTime,
  isValidIsoDate,
  isValidTimeString,
} from "@/src/shared/time/calendar";
import { SESSION_STATUSES } from "../domain/status";

const isoDateSchema = z.string().refine(isValidIsoDate, "Enter a valid date (YYYY-MM-DD)");
const timeSchema = z.string().refine(isValidTimeString, "Enter a valid time (HH:mm)");

const emptyToUndefined = (value: unknown): unknown =>
  value === "" || value === undefined || value === null ? undefined : value;

const toOptionalNumber = (value: unknown): unknown => {
  const cleaned = emptyToUndefined(value);
  if (typeof cleaned === "string") {
    return Number(cleaned);
  }
  return cleaned;
};

const nullableTermId = z.preprocess(
  (value) => (value === "" || value === undefined || value === null ? null : value),
  z.string().min(1).nullable(),
);

const optionalCapacity = z.preprocess(
  toOptionalNumber,
  z
    .number({ invalid_type_error: "Capacity must be a number" })
    .int("Capacity must be a whole number")
    .min(1, "Capacity must be at least 1")
    .max(100, "Capacity must be at most 100")
    .optional(),
);

const requiredCapacity = z.preprocess(
  toOptionalNumber,
  z
    .number({
      required_error: "Capacity is required",
      invalid_type_error: "Capacity must be a number",
    })
    .int("Capacity must be a whole number")
    .min(1, "Capacity must be at least 1")
    .max(100, "Capacity must be at most 100"),
);

function addTimeOrderIssue(
  data: { startTime: string; endTime: string },
  context: z.RefinementCtx,
): void {
  if (
    isValidTimeString(data.startTime) &&
    isValidTimeString(data.endTime) &&
    !isEndTimeAfterStartTime(data.startTime, data.endTime)
  ) {
    context.addIssue({
      code: z.ZodIssueCode.custom,
      path: ["endTime"],
      message: "End time must be after the start time",
    });
  }
}

export const createSessionSchema = z
  .object({
    academicYearId: z.string().min(1, "Select an academic year"),
    classId: z.string().min(1, "Select a class"),
    termId: nullableTermId,
    date: isoDateSchema,
    startTime: timeSchema,
    endTime: timeSchema,
    capacity: optionalCapacity,
    status: z.enum(SESSION_STATUSES).default("PLANNED"),
  })
  .superRefine(addTimeOrderIssue);

export type CreateSessionInput = z.input<typeof createSessionSchema>;

export const updateSessionSchema = z
  .object({
    sessionId: z.string().min(1),
    classId: z.string().min(1, "Select a class"),
    termId: nullableTermId,
    date: isoDateSchema,
    startTime: timeSchema,
    endTime: timeSchema,
    capacity: requiredCapacity,
    status: z.enum(SESSION_STATUSES),
  })
  .superRefine(addTimeOrderIssue);

export type UpdateSessionInput = z.input<typeof updateSessionSchema>;

const weekdaySchema = z.preprocess(
  (value) => (typeof value === "string" && value.trim() !== "" ? Number(value) : value),
  z.number().int().min(0).max(6),
);

const timeSlotSchema = z
  .object({
    startTime: timeSchema,
    endTime: timeSchema,
  })
  .superRefine((slot, context) => {
    if (
      isValidTimeString(slot.startTime) &&
      isValidTimeString(slot.endTime) &&
      !isEndTimeAfterStartTime(slot.startTime, slot.endTime)
    ) {
      context.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["endTime"],
        message: "End time must be after the start time",
      });
    }
  });

export const createSessionsBulkSchema = z
  .object({
    academicYearId: z.string().min(1, "Select an academic year"),
    classId: z.string().min(1, "Select a class"),
    termId: nullableTermId,
    startDate: isoDateSchema,
    endDate: isoDateSchema,
    weekdays: z
      .array(weekdaySchema)
      .min(1, "Select at least one weekday")
      .transform((days) => Array.from(new Set(days))),
    timeSlots: z
      .array(timeSlotSchema)
      .min(1, "Add at least one time slot")
      .max(5, "At most 5 time slots are allowed"),
    capacity: optionalCapacity,
    status: z.enum(SESSION_STATUSES).default("PLANNED"),
  })
  .superRefine((data, context) => {
    if (data.endDate < data.startDate) {
      context.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["endDate"],
        message: "End date must be on or after the start date",
      });
    }
  });

export type CreateSessionsBulkInput = z.input<typeof createSessionsBulkSchema>;

export const sessionFiltersSchema = z.object({
  academicYearId: z.preprocess(emptyToUndefined, z.string().min(1).optional()),
  classId: z.preprocess(emptyToUndefined, z.string().min(1).optional()),
  status: z.preprocess(emptyToUndefined, z.enum(SESSION_STATUSES).optional()),
  fromDate: z.preprocess(
    emptyToUndefined,
    z.string().refine(isValidIsoDate, "Invalid from date").optional(),
  ),
  toDate: z.preprocess(
    emptyToUndefined,
    z.string().refine(isValidIsoDate, "Invalid to date").optional(),
  ),
});

export type SessionFilters = z.infer<typeof sessionFiltersSchema>;

export function parseSessionFilters(
  raw: Record<string, string | string[] | undefined>,
): SessionFilters {
  const flattened: Record<string, string | undefined> = {};
  for (const [key, value] of Object.entries(raw)) {
    flattened[key] = Array.isArray(value) ? value[0] : value;
  }
  const parsed = sessionFiltersSchema.safeParse(flattened);
  return parsed.success ? parsed.data : {};
}
