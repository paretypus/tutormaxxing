"use server";

import { revalidatePath } from "next/cache";
import { addUserRole, createUser } from "@/src/modules/identity/application/users";
import { requireRole } from "@/src/shared/auth/current-actor";
import { isAppError, ValidationError } from "@/src/shared/errors/app-error";
import { ROUTES } from "@/src/shared/navigation/routes";

export interface CreateUserFormState {
  error?: string;
  fieldErrors?: Record<string, string>;
  successMessage?: string;
}

function extractFieldErrors(error: ValidationError): Record<string, string> | undefined {
  if (!error.details || typeof error.details !== "object") {
    return undefined;
  }

  const fieldErrors: Record<string, string> = {};
  for (const [field, messages] of Object.entries(error.details as Record<string, unknown>)) {
    if (Array.isArray(messages) && typeof messages[0] === "string") {
      fieldErrors[field] = messages[0];
    }
  }

  return Object.keys(fieldErrors).length > 0 ? fieldErrors : undefined;
}

export async function createUserAction(
  _previousState: CreateUserFormState,
  formData: FormData,
): Promise<CreateUserFormState> {
  try {
    const actor = await requireRole("ADMIN");
    const roles = formData
      .getAll("roles")
      .filter((value): value is string => typeof value === "string");
    const displayName = formData.get("displayName");
    const email = formData.get("email");
    const password = formData.get("password");

    const user = await createUser(actor, {
      displayName: typeof displayName === "string" ? displayName : "",
      email: typeof email === "string" ? email : "",
      password: typeof password === "string" ? password : "",
      roles,
    });

    revalidatePath(ROUTES.adminUsers);
    return { successMessage: `Account created for ${user.email}.` };
  } catch (error) {
    if (isAppError(error)) {
      return {
        error: error.message,
        fieldErrors: error instanceof ValidationError ? extractFieldErrors(error) : undefined,
      };
    }
    throw error;
  }
}

export async function addUserRoleAction(
  _previousState: CreateUserFormState,
  formData: FormData,
): Promise<CreateUserFormState> {
  try {
    const actor = await requireRole("ADMIN");
    const userId = formData.get("userId");
    const role = formData.get("role");
    const user = await addUserRole(actor, {
      userId: typeof userId === "string" ? userId : "",
      role: typeof role === "string" ? role : "",
    });
    revalidatePath(ROUTES.adminUsers);
    revalidatePath(ROUTES.adminTutorsNew);
    revalidatePath(ROUTES.adminStudentsNew);
    return { successMessage: `Added role to ${user.email}.` };
  } catch (error) {
    if (isAppError(error)) {
      return {
        error: error.message,
        fieldErrors: error instanceof ValidationError ? extractFieldErrors(error) : undefined,
      };
    }
    throw error;
  }
}
