"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import {
  addEnrolment,
  changeEnrolmentClass,
  createStudent,
  discontinueEnrolment,
  updateStudent,
} from "@/src/modules/students";
import { requireRole } from "@/src/shared/auth/current-actor";
import { getFormString, toActionFormError } from "@/src/shared/forms/validation";
import type { ActionFormState } from "@/src/shared/forms/types";
import { ROUTES } from "@/src/shared/navigation/routes";

function readProfileFields(formData: FormData) {
  return {
    name: getFormString(formData, "name"),
    grade: getFormString(formData, "grade"),
    school: getFormString(formData, "school"),
    phone: getFormString(formData, "phone"),
    englishLevel: getFormString(formData, "englishLevel"),
    guardianName: getFormString(formData, "guardianName"),
    guardianContact: getFormString(formData, "guardianContact"),
    depositStatus: getFormString(formData, "depositStatus"),
  };
}

export async function createStudentAction(
  _previousState: ActionFormState,
  formData: FormData,
): Promise<ActionFormState> {
  try {
    const actor = await requireRole("ADMIN");
    const accountModeRaw = getFormString(formData, "accountMode");
    const accountMode =
      accountModeRaw === "existing" || accountModeRaw === "new" || accountModeRaw === "none"
        ? accountModeRaw
        : undefined;
    const student = await createStudent(actor, {
      ...readProfileFields(formData),
      accountMode,
      userId: getFormString(formData, "userId"),
      loginEmail: getFormString(formData, "loginEmail"),
      loginPassword: getFormString(formData, "loginPassword"),
    });
    revalidatePath(ROUTES.adminStudents);
    redirect(`/admin/students/${student.id}`);
  } catch (error) {
    return toActionFormError(error);
  }
}

export async function updateStudentAction(
  _previousState: ActionFormState,
  formData: FormData,
): Promise<ActionFormState> {
  try {
    const actor = await requireRole("ADMIN");
    const studentProfileId = getFormString(formData, "studentProfileId");
    await updateStudent(actor, {
      studentProfileId,
      ...readProfileFields(formData),
    });
    revalidatePath(ROUTES.adminStudents);
    revalidatePath(`/admin/students/${studentProfileId}`);
    return { successMessage: "Student profile updated." };
  } catch (error) {
    return toActionFormError(error);
  }
}

export async function enrolStudentAction(
  _previousState: ActionFormState,
  formData: FormData,
): Promise<ActionFormState> {
  try {
    const actor = await requireRole("ADMIN");
    const studentProfileId = getFormString(formData, "studentProfileId");
    const enrolment = await addEnrolment(actor, {
      studentProfileId,
      academicYearId: getFormString(formData, "academicYearId"),
      classId: getFormString(formData, "classId"),
    });
    revalidatePath(ROUTES.adminStudents);
    revalidatePath(`/admin/students/${studentProfileId}`);
    revalidatePath(`/admin/academic-years/${enrolment.academicYearId}`);
    return {
      successMessage: `Enrolled in ${enrolment.academicYearName} · ${enrolment.className} as Trial.`,
    };
  } catch (error) {
    return toActionFormError(error);
  }
}

export async function changeEnrolmentClassAction(
  _previousState: ActionFormState,
  formData: FormData,
): Promise<ActionFormState> {
  try {
    const actor = await requireRole("ADMIN");
    const studentProfileId = getFormString(formData, "studentProfileId");
    const enrolment = await changeEnrolmentClass(actor, {
      enrolmentId: getFormString(formData, "enrolmentId"),
      classId: getFormString(formData, "classId"),
    });
    revalidatePath(ROUTES.adminStudents);
    revalidatePath(`/admin/students/${studentProfileId}`);
    revalidatePath(`/admin/academic-years/${enrolment.academicYearId}`);
    return { successMessage: `Moved to ${enrolment.className}.` };
  } catch (error) {
    return toActionFormError(error);
  }
}

export async function discontinueEnrolmentAction(
  _previousState: ActionFormState,
  formData: FormData,
): Promise<ActionFormState> {
  try {
    const actor = await requireRole("ADMIN");
    const studentProfileId = getFormString(formData, "studentProfileId");
    await discontinueEnrolment(actor, {
      enrolmentId: getFormString(formData, "enrolmentId"),
    });
    revalidatePath(ROUTES.adminStudents);
    revalidatePath(`/admin/students/${studentProfileId}`);
    return { successMessage: "Enrolment marked discontinued." };
  } catch (error) {
    return toActionFormError(error);
  }
}
