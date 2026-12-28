"use server";

import { revalidatePath } from "next/cache";
import { requestAvailabilityChange, saveTutorAvailability } from "@/src/modules/availability";
import { requireRole } from "@/src/shared/auth/current-actor";
import { getFormString, toActionFormError } from "@/src/shared/forms/validation";
import type { ActionFormState } from "@/src/shared/forms/types";
import { ROUTES } from "@/src/shared/navigation/routes";

export async function saveAvailabilityAction(
  _previousState: ActionFormState,
  formData: FormData,
): Promise<ActionFormState> {
  try {
    const actor = await requireRole("TUTOR");
    const dates = formData
      .getAll("dates")
      .filter((value): value is string => typeof value === "string");
    const intentValue = getFormString(formData, "intent");

    const result = await saveTutorAvailability(actor, {
      academicYearId: getFormString(formData, "academicYearId"),
      month: getFormString(formData, "month"),
      intent: intentValue === "submit" ? "submit" : "draft",
      dates,
    });

    revalidatePath(ROUTES.tutorAvailability);
    revalidatePath(ROUTES.tutorDashboard);
    revalidatePath(ROUTES.adminAvailability);
    return {
      successMessage: result.status === "SUBMITTED" ? "Availability submitted." : "Draft saved.",
    };
  } catch (error) {
    return toActionFormError(error);
  }
}

export async function requestAvailabilityChangeAction(
  _previousState: ActionFormState,
  formData: FormData,
): Promise<ActionFormState> {
  try {
    const actor = await requireRole("TUTOR");
    await requestAvailabilityChange(actor, {
      academicYearId: getFormString(formData, "academicYearId"),
      date: getFormString(formData, "date"),
      requestedAvailability: getFormString(formData, "requestedAvailability"),
      leadAgreementConfirmed: getFormString(formData, "leadAgreementConfirmed"),
      reason: getFormString(formData, "reason"),
    });

    revalidatePath(ROUTES.tutorAvailability);
    revalidatePath(ROUTES.tutorDashboard);
    revalidatePath(ROUTES.adminAvailability);
    return { successMessage: "Change request submitted for admin review." };
  } catch (error) {
    return toActionFormError(error);
  }
}
