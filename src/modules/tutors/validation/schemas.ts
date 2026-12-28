import { z } from "zod";
import { emailSchema, passwordSchema } from "@/src/modules/identity/validation/schemas";

const emptyToUndefined = (value: unknown): unknown =>
  value === "" || value === undefined || value === null ? undefined : value;

export const contactNumberSchema = z
  .string()
  .trim()
  .min(1, "Contact number is required")
  .max(50, "Contact number must be at most 50 characters");

const createNewTutorSchema = z.object({
  accountMode: z.literal("new"),
  displayName: z
    .string()
    .trim()
    .min(1, "Name is required")
    .max(100, "Name must be at most 100 characters"),
  email: emailSchema,
  password: passwordSchema,
  contactNumber: contactNumberSchema,
});

const linkExistingTutorSchema = z.object({
  accountMode: z.literal("existing"),
  userId: z.string().min(1, "Select an account"),
  contactNumber: contactNumberSchema,
});

export const createTutorSchema = z.preprocess(
  (value) => (typeof value === "object" && value !== null ? value : {}),
  z.discriminatedUnion("accountMode", [createNewTutorSchema, linkExistingTutorSchema]),
);

export type CreateTutorInput = z.input<typeof createTutorSchema>;

export const updateTutorSchema = z.object({
  tutorProfileId: z.string().min(1),
  displayName: z
    .string()
    .trim()
    .min(1, "Name is required")
    .max(100, "Name must be at most 100 characters"),
  contactNumber: contactNumberSchema,
});

export type UpdateTutorInput = z.input<typeof updateTutorSchema>;

export const addTutorYearMembershipSchema = z.object({
  tutorProfileId: z.string().min(1),
  academicYearId: z.string().min(1, "Select an academic year"),
});

export type AddTutorYearMembershipInput = z.input<typeof addTutorYearMembershipSchema>;

export const removeTutorYearMembershipSchema = z.object({
  membershipId: z.string().min(1),
});

export const tutorFiltersSchema = z.object({
  search: z.preprocess(emptyToUndefined, z.string().trim().max(100).optional()),
  academicYearId: z.preprocess(emptyToUndefined, z.string().min(1).optional()),
});

export type TutorFilters = z.infer<typeof tutorFiltersSchema>;

export function parseTutorFilters(
  raw: Record<string, string | string[] | undefined>,
): TutorFilters {
  const flattened: Record<string, string | undefined> = {};
  for (const [key, value] of Object.entries(raw)) {
    flattened[key] = Array.isArray(value) ? value[0] : value;
  }
  const parsed = tutorFiltersSchema.safeParse(flattened);
  return parsed.success ? parsed.data : {};
}
