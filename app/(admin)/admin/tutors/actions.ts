"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import {
  addTutorYearMembership,
  createTutor,
  removeTutorYearMembership,
  updateTutor,
} from "@/src/modules/tutors";
import { requireRole } from "@/src/shared/auth/current-actor";
import { getFormString, toActionFormError } from "@/src/shared/forms/validation";
import type { ActionFormState } from "@/src/shared/forms/types";
import { ROUTES } from "@/src/shared/navigation/routes";

export async function createTutorAction(
  _previousState: ActionFormState,
  formData: FormData,
): Promise<ActionFormState> {
  try {
    const actor = await requireRole("ADMIN");
    const accountMode = getFormString(formData, "accountMode") === "existing" ? "existing" : "new";
    const contactNumber = getFormString(formData, "contactNumber");

    const tutor = await createTutor(
      actor,
      accountMode === "existing"
        ? {
            accountMode,
            userId: getFormString(formData, "userId"),
            contactNumber,
          }
        : {
            accountMode,
            displayName: getFormString(formData, "displayName"),
            email: getFormString(formData, "email"),
            password: getFormString(formData, "password"),
            contactNumber,
          },
    );

    revalidatePath(ROUTES.adminTutors);
    redirect(`/admin/tutors/${tutor.id}`);
  } catch (error) {
    return toActionFormError(error);
  }
}

export async function updateTutorAction(
  _previousState: ActionFormState,
  formData: FormData,
): Promise<ActionFormState> {
  try {
    const actor = await requireRole("ADMIN");
    const tutorProfileId = getFormString(formData, "tutorProfileId");
    await updateTutor(actor, {
      tutorProfileId,
      displayName: getFormString(formData, "displayName"),
      contactNumber: getFormString(formData, "contactNumber"),
    });
    revalidatePath(ROUTES.adminTutors);
    revalidatePath(`/admin/tutors/${tutorProfileId}`);
    return { successMessage: "Tutor profile updated." };
  } catch (error) {
    return toActionFormError(error);
  }
}

export async function addTutorYearMembershipAction(
  _previousState: ActionFormState,
  formData: FormData,
): Promise<ActionFormState> {
  try {
    const actor = await requireRole("ADMIN");
    const tutorProfileId = getFormString(formData, "tutorProfileId");
    const membership = await addTutorYearMembership(actor, {
      tutorProfileId,
      academicYearId: getFormString(formData, "academicYearId"),
    });
    revalidatePath(`/admin/tutors/${tutorProfileId}`);
    revalidatePath(`/admin/academic-years/${membership.academicYearId}`);
    return { successMessage: `Added to ${membership.academicYearName}.` };
  } catch (error) {
    return toActionFormError(error);
  }
}

export async function removeTutorYearMembershipAction(
  _previousState: ActionFormState,
  formData: FormData,
): Promise<ActionFormState> {
  try {
    const actor = await requireRole("ADMIN");
    const tutorProfileId = getFormString(formData, "tutorProfileId");
    await removeTutorYearMembership(actor, {
      membershipId: getFormString(formData, "membershipId"),
    });
    revalidatePath(`/admin/tutors/${tutorProfileId}`);
    return { successMessage: "Membership removed." };
  } catch (error) {
    return toActionFormError(error);
  }
}
