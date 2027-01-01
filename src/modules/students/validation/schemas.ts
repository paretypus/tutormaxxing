import { z } from "zod";
import { ENGLISH_LEVELS, STUDENT_STATUSES } from "../domain/profile";

const emptyToUndefined = (value: unknown): unknown => {
  if (typeof value === "string") {
    return value.trim() === "" ? undefined : value;
  }
  return value === undefined || value === null ? undefined : value;
};

function optionalText(label: string, maxLength: number) {
  return z.preprocess(
    emptyToUndefined,
    z.string().trim().max(maxLength, `${label} must be at most ${maxLength} characters`).optional(),
  );
}

const profileFields = {
  name: z
    .string()
    .trim()
    .min(1, "Name is required")
    .max(100, "Name must be at most 100 characters"),
  grade: z
    .string()
    .trim()
    .min(1, "Grade is required")
    .max(50, "Grade must be at most 50 characters"),
  school: z
    .string()
    .trim()
    .min(1, "School is required")
    .max(120, "School must be at most 120 characters"),
  phone: optionalText("Phone", 30),
  englishLevel: z.enum(ENGLISH_LEVELS, {
    errorMap: () => ({ message: "Select an English level" }),
  }),
  guardianName: optionalText("Guardian name", 100),
  guardianContact: optionalText("Guardian contact", 100),
  depositStatus: optionalText("Deposit status", 100),
};

const optionalLoginEmail = z.preprocess(
  emptyToUndefined,
  z
    .string()
    .trim()
    .toLowerCase()
    .email("Enter a valid email address")
    .max(254, "Email is too long")
    .optional(),
);

const optionalLoginPassword = z.preprocess(
  emptyToUndefined,
  z
    .string()
    .min(8, "Password must be at least 8 characters")
    .max(128, "Password must be at most 128 characters")
    .optional(),
);

const createStudentAccountMode = z.preprocess(
  emptyToUndefined,
  z.enum(["none", "new", "existing"]).optional(),
);

export const createStudentSchema = z
  .object({
    ...profileFields,
    accountMode: createStudentAccountMode,
    userId: z.preprocess(emptyToUndefined, z.string().min(1, "Select an account").optional()),
    loginEmail: optionalLoginEmail,
    loginPassword: optionalLoginPassword,
  })
  .superRefine((data, context) => {
    const accountMode =
      data.accountMode ?? (data.loginEmail || data.loginPassword ? "new" : "none");

    if (accountMode === "existing" && !data.userId) {
      context.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["userId"],
        message: "Select an account",
      });
    }

    if (accountMode === "new" && Boolean(data.loginEmail) !== Boolean(data.loginPassword)) {
      context.addIssue({
        code: z.ZodIssueCode.custom,
        path: [data.loginEmail ? "loginPassword" : "loginEmail"],
        message: "Email and password are required together to create a student login",
      });
    }

    if (accountMode === "new" && !data.loginEmail && !data.loginPassword) {
      context.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["loginEmail"],
        message: "Email and password are required together to create a student login",
      });
    }
  });

export type CreateStudentInput = z.input<typeof createStudentSchema>;

export const updateStudentSchema = z.object({
  studentProfileId: z.string().min(1),
  ...profileFields,
});

export type UpdateStudentInput = z.input<typeof updateStudentSchema>;

export const enrolStudentSchema = z.object({
  studentProfileId: z.string().min(1),
  academicYearId: z.string().min(1, "Select an academic year"),
  classId: z.string().min(1, "Select a class"),
});

export type EnrolStudentInput = z.input<typeof enrolStudentSchema>;

export const discontinueEnrolmentSchema = z.object({
  enrolmentId: z.string().min(1),
});

export const changeEnrolmentClassSchema = z.object({
  enrolmentId: z.string().min(1),
  classId: z.string().min(1, "Select a class"),
});

export type ChangeEnrolmentClassInput = z.input<typeof changeEnrolmentClassSchema>;

export const studentFiltersSchema = z.object({
  search: z.preprocess(emptyToUndefined, z.string().trim().max(100).optional()),
  academicYearId: z.preprocess(emptyToUndefined, z.string().min(1).optional()),
  classId: z.preprocess(emptyToUndefined, z.string().min(1).optional()),
  grade: z.preprocess(emptyToUndefined, z.string().trim().max(50).optional()),
  englishLevel: z.preprocess(emptyToUndefined, z.enum(ENGLISH_LEVELS).optional()),
  status: z.preprocess(emptyToUndefined, z.enum(STUDENT_STATUSES).optional()),
});

export type StudentFilters = z.infer<typeof studentFiltersSchema>;

export function parseStudentFilters(
  raw: Record<string, string | string[] | undefined>,
): StudentFilters {
  const flattened: Record<string, string | undefined> = {};
  for (const [key, value] of Object.entries(raw)) {
    flattened[key] = Array.isArray(value) ? value[0] : value;
  }
  const parsed = studentFiltersSchema.safeParse(flattened);
  return parsed.success ? parsed.data : {};
}
