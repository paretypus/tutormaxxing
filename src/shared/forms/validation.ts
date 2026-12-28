import { isAppError, ValidationError } from "../errors/app-error";
import type { ActionFormState } from "./types";

export function validationFieldErrors(error: ValidationError): Record<string, string> | undefined {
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

export function toActionFormError(error: unknown): ActionFormState {
  if (isAppError(error)) {
    return {
      error: error.message,
      fieldErrors: error instanceof ValidationError ? validationFieldErrors(error) : undefined,
    };
  }
  throw error;
}

export function getFormString(formData: FormData, key: string): string {
  const value = formData.get(key);
  return typeof value === "string" ? value : "";
}
