"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import {
  createAcademicYear,
  createClass,
  createTerm,
  deleteClass,
  deleteTerm,
  renameClass,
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
      classNames: formData
        .getAll("classNames")
        .filter((value): value is string => typeof value === "string"),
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

export async function createClassAction(
  _previousState: ActionFormState,
  formData: FormData,
): Promise<ActionFormState> {
  try {
    const actor = await requireRole("ADMIN");
    const academicYearId = getFormString(formData, "academicYearId");
    const academicClass = await createClass(actor, {
      academicYearId,
      name: getFormString(formData, "name"),
    });
    revalidatePath(`/admin/academic-years/${academicYearId}`);
    revalidatePath(ROUTES.adminSessionsNew);
    revalidatePath(ROUTES.adminSessionsBulk);
    return { successMessage: `Class "${academicClass.name}" added.` };
  } catch (error) {
    return toActionFormError(error);
  }
}

export async function renameClassAction(
  _previousState: ActionFormState,
  formData: FormData,
): Promise<ActionFormState> {
  try {
    const actor = await requireRole("ADMIN");
    const academicYearId = getFormString(formData, "academicYearId");
    const academicClass = await renameClass(actor, {
      classId: getFormString(formData, "classId"),
      name: getFormString(formData, "name"),
    });
    revalidatePath(`/admin/academic-years/${academicYearId}`);
    revalidatePath(ROUTES.adminSessions);
    return { successMessage: `Class renamed to "${academicClass.name}".` };
  } catch (error) {
    return toActionFormError(error);
  }
}

export async function deleteClassAction(
  _previousState: ActionFormState,
  formData: FormData,
): Promise<ActionFormState> {
  try {
    const actor = await requireRole("ADMIN");
    const academicYearId = getFormString(formData, "academicYearId");
    await deleteClass(actor, { classId: getFormString(formData, "classId") });
    revalidatePath(`/admin/academic-years/${academicYearId}`);
    revalidatePath(ROUTES.adminSessionsNew);
    revalidatePath(ROUTES.adminSessionsBulk);
    return { successMessage: "Class removed." };
  } catch (error) {
    return toActionFormError(error);
  }
}
