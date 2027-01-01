import { z } from "zod";
import { isValidIsoDate } from "@/src/shared/time/calendar";
import { ACADEMIC_YEAR_STATUSES, DEFAULT_YEAR_SETTINGS } from "../domain/status";

const isoDateSchema = z.string().refine(isValidIsoDate, "Enter a valid date (YYYY-MM-DD)");

function boundedInteger(min: number, max: number, label: string) {
  return z.preprocess(
    (value) =>
      typeof value === "string" ? (value.trim() === "" ? undefined : Number(value)) : value,
    z
      .number({
        required_error: `${label} is required`,
        invalid_type_error: `${label} must be a number`,
      })
      .int(`${label} must be a whole number`)
      .min(min, `${label} must be at least ${min}`)
      .max(max, `${label} must be at most ${max}`),
  );
}

export const yearSettingsSchema = z.object({
  sessionDefaultCapacity: boundedInteger(1, 100, "Default capacity"),
  tutorMinSessionsPerMonth: boundedInteger(0, 100, "Tutor minimum sessions"),
  studentMinSessions: boundedInteger(0, 100, "Student minimum sessions"),
  attendanceRequiredPercentage: boundedInteger(1, 100, "Attendance requirement"),
});

export type YearSettingsInput = z.input<typeof yearSettingsSchema>;
export type YearSettings = z.output<typeof yearSettingsSchema>;

const yearNameSchema = z
  .string()
  .trim()
  .min(1, "Academic year name is required")
  .max(100, "Academic year name must be at most 100 characters");

const classNameSchema = z
  .string()
  .trim()
  .min(1, "Class name is required")
  .max(100, "Class name must be at most 100 characters");

const classNamesSchema = z.preprocess((value) => {
  if (typeof value === "string") {
    return [value];
  }
  return value;
}, z.array(classNameSchema).min(1, "Add at least one class"));

export const createAcademicYearSchema = z
  .object({
    name: yearNameSchema,
    startDate: isoDateSchema,
    endDate: isoDateSchema,
    classNames: classNamesSchema,
    settings: yearSettingsSchema.default(DEFAULT_YEAR_SETTINGS),
  })
  .superRefine((data, context) => {
    if (data.endDate < data.startDate) {
      context.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["endDate"],
        message: "End date must be on or after the start date",
      });
    }

    const seen = new Set<string>();
    for (const [index, className] of data.classNames.entries()) {
      const key = className.toLowerCase();
      if (seen.has(key)) {
        context.addIssue({
          code: z.ZodIssueCode.custom,
          path: ["classNames", index],
          message: "Class names must be unique",
        });
      }
      seen.add(key);
    }
  });

export type CreateAcademicYearInput = z.input<typeof createAcademicYearSchema>;

export const updateAcademicYearSchema = z
  .object({
    academicYearId: z.string().min(1),
    name: yearNameSchema,
    startDate: isoDateSchema,
    endDate: isoDateSchema,
    status: z.enum(ACADEMIC_YEAR_STATUSES),
    settings: yearSettingsSchema,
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

export type UpdateAcademicYearInput = z.input<typeof updateAcademicYearSchema>;

export const createTermSchema = z
  .object({
    academicYearId: z.string().min(1),
    name: z
      .string()
      .trim()
      .min(1, "Term name is required")
      .max(100, "Term name must be at most 100 characters"),
    startDate: isoDateSchema,
    endDate: isoDateSchema,
  })
  .superRefine((data, context) => {
    if (data.endDate < data.startDate) {
      context.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["endDate"],
        message: "Term end date must be on or after the start date",
      });
    }
  });

export type CreateTermInput = z.input<typeof createTermSchema>;

export const deleteTermSchema = z.object({
  termId: z.string().min(1),
});

export const createClassSchema = z.object({
  academicYearId: z.string().min(1),
  name: classNameSchema,
});

export type CreateClassInput = z.input<typeof createClassSchema>;

export const renameClassSchema = z.object({
  classId: z.string().min(1),
  name: classNameSchema,
});

export type RenameClassInput = z.input<typeof renameClassSchema>;

export const deleteClassSchema = z.object({
  classId: z.string().min(1),
});
