import { z } from "zod";
import { ROLE_CODES } from "../domain/roles";

export const emailSchema = z
  .string()
  .trim()
  .toLowerCase()
  .min(1, "Email is required")
  .email("Enter a valid email address")
  .max(254, "Email is too long");

export const passwordSchema = z
  .string()
  .min(8, "Password must be at least 8 characters")
  .max(128, "Password must be at most 128 characters");

export const createUserSchema = z.object({
  displayName: z
    .string()
    .trim()
    .min(1, "Name is required")
    .max(100, "Name must be at most 100 characters"),
  email: emailSchema,
  password: passwordSchema,
  roles: z
    .array(z.enum(ROLE_CODES))
    .min(1, "Select at least one role")
    .transform((roles) => Array.from(new Set(roles))),
});

export type CreateUserInput = z.input<typeof createUserSchema>;
export type ValidatedCreateUserInput = z.output<typeof createUserSchema>;

export const addUserRoleSchema = z.object({
  userId: z.string().min(1),
  role: z.enum(ROLE_CODES),
});

export type AddUserRoleInput = z.input<typeof addUserRoleSchema>;

export const credentialsSchema = z.object({
  email: emailSchema,
  password: z.string().min(1, "Password is required").max(128, "Password is too long"),
});

export type CredentialsInput = z.infer<typeof credentialsSchema>;
