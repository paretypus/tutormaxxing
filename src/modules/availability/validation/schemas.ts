import { z } from "zod";
import { isValidIsoDate, isValidMonthString } from "@/src/shared/time/calendar";

const monthSchema = z.string().refine(isValidMonthString, "Select a valid month (YYYY-MM)");

const isoDateSchema = z.string().refine(isValidIsoDate, "Select a valid date");

export const saveAvailabilitySchema = z.object({
  academicYearId: z.string().min(1, "Select an academic year"),
  month: monthSchema,
  intent: z.enum(["draft", "submit"]).default("draft"),
  dates: z
    .array(isoDateSchema)
    .default([])
    .transform((dates) => Array.from(new Set(dates))),
});

export type SaveAvailabilityInput = z.input<typeof saveAvailabilitySchema>;

const booleanFromForm = z.preprocess(
  (value) => {
    if (typeof value === "string") {
      if (value === "true") return true;
      if (value === "false") return false;
    }
    return value;
  },
  z.boolean({
    required_error: "Choose the requested change",
    invalid_type_error: "Choose the requested change",
  }),
);

const leadAgreementFromForm = z.preprocess(
  (value) => value === true || value === "true" || value === "on" || value === "1",
  z.boolean(),
);

export const requestAvailabilityChangeSchema = z
  .object({
    academicYearId: z.string().min(1, "Select an academic year"),
    date: isoDateSchema,
    requestedAvailability: booleanFromForm,
    leadAgreementConfirmed: leadAgreementFromForm,
    reason: z
      .string()
      .trim()
      .min(1, "Reason is required")
      .max(500, "Reason must be at most 500 characters"),
  })
  .superRefine((data, context) => {
    if (!data.requestedAvailability && !data.leadAgreementConfirmed) {
      context.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["leadAgreementConfirmed"],
        message: "You must confirm you have spoken with SHINE leads and obtained their agreement",
      });
    }
  });

export type RequestAvailabilityChangeInput = z.input<typeof requestAvailabilityChangeSchema>;
