"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import {
  createAcademicYear,
  createTerm,
  deleteTerm,
  updateAcademicYear,
} from "@/src/modules/academic-years";
import { requireRole } from "@/src/shared/auth/current-actor";
import { getFormString, toActionFormError } from "@/src/shared/forms/validation";
import type { ActionFormState } from "@/src/shared/forms/types";
import { ROUTES } from "@/src/shared/navigation/routes";

export async function createAcademicYearAction(
  _previousState: ActionFormState,
  formData: FormData,
): Promise<ActionFormState> {
  try {
    const actor = await requireRole("ADMIN");
    const year = await createAcademicYear(actor, {
      name: getFormString(formData, "name"),
      startDate: getFormString(formData, "startDate"),
      endDate: getFormString(formData, "endDate"),
      settings: {
        sessionDefaultCapacity: getFormString(formData, "sessionDefaultCapacity"),
        tutorMinSessionsPerMonth: getFormString(formData, "tutorMinSessionsPerMonth"),
        studentMinSessions: getFormString(formData, "studentMinSessions"),
        attendanceRequiredPercentage: getFormString(formData, "attendanceRequiredPercentage"),
      },
    });
    revalidatePath(ROUTES.adminAcademicYears);
    redirect(`/admin/academic-years/${year.id}`);
  } catch (error) {
    return toActionFormError(error);
  }
}

export async function updateAcademicYearAction(
  _previousState: ActionFormState,
  formData: FormData,
): Promise<ActionFormState> {
  try {
    const actor = await requireRole("ADMIN");
    const academicYearId = getFormString(formData, "academicYearId");
    const year = await updateAcademicYear(actor, {
      academicYearId,
      name: getFormString(formData, "name"),
      startDate: getFormString(formData, "startDate"),
      endDate: getFormString(formData, "endDate"),
      status: getFormString(formData, "status"),
      settings: {
        sessionDefaultCapacity: getFormString(formData, "sessionDefaultCapacity"),
        tutorMinSessionsPerMonth: getFormString(formData, "tutorMinSessionsPerMonth"),
        studentMinSessions: getFormString(formData, "studentMinSessions"),
        attendanceRequiredPercentage: getFormString(formData, "attendanceRequiredPercentage"),
      },
    });
    revalidatePath(ROUTES.adminAcademicYears);
    revalidatePath(`/admin/academic-years/${year.id}`);
    revalidatePath(ROUTES.adminSessions);
    return { successMessage: "Academic year updated." };
  } catch (error) {
    return toActionFormError(error);
  }
}

export async function createTermAction(
  _previousState: ActionFormState,
  formData: FormData,
): Promise<ActionFormState> {
  try {
    const actor = await requireRole("ADMIN");
    const academicYearId = getFormString(formData, "academicYearId");
    const term = await createTerm(actor, {
      academicYearId,
      name: getFormString(formData, "name"),
      startDate: getFormString(formData, "startDate"),
      endDate: getFormString(formData, "endDate"),
    });
    revalidatePath(`/admin/academic-years/${academicYearId}`);
    revalidatePath(ROUTES.adminSessionsNew);
    return { successMessage: `Term "${term.name}" added.` };
  } catch (error) {
    return toActionFormError(error);
  }
}

export async function deleteTermAction(
  _previousState: ActionFormState,
  formData: FormData,
): Promise<ActionFormState> {
  try {
    const actor = await requireRole("ADMIN");
    const academicYearId = getFormString(formData, "academicYearId");
    await deleteTerm(actor, { termId: getFormString(formData, "termId") });
    revalidatePath(`/admin/academic-years/${academicYearId}`);
    revalidatePath(ROUTES.adminSessionsNew);
    return { successMessage: "Term removed." };
  } catch (error) {
    return toActionFormError(error);
  }
}
