"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createSession, createSessionsBulk, updateSession } from "@/src/modules/sessions";
import { requireRole } from "@/src/shared/auth/current-actor";
import { getFormString, toActionFormError } from "@/src/shared/forms/validation";
import type { ActionFormState } from "@/src/shared/forms/types";
import { ROUTES } from "@/src/shared/navigation/routes";

export async function createSessionAction(
  _previousState: ActionFormState,
  formData: FormData,
): Promise<ActionFormState> {
  try {
    const actor = await requireRole("ADMIN");
    const session = await createSession(actor, {
      academicYearId: getFormString(formData, "academicYearId"),
      classId: getFormString(formData, "classId"),
      termId: getFormString(formData, "termId"),
      date: getFormString(formData, "date"),
      startTime: getFormString(formData, "startTime"),
      endTime: getFormString(formData, "endTime"),
      capacity: getFormString(formData, "capacity"),
      status: getFormString(formData, "status"),
    });
    revalidatePath(ROUTES.adminSessions);
    revalidatePath(`/admin/academic-years/${session.academicYearId}`);
    redirect(`/admin/sessions/${session.id}`);
  } catch (error) {
    return toActionFormError(error);
  }
}

export async function updateSessionAction(
  _previousState: ActionFormState,
  formData: FormData,
): Promise<ActionFormState> {
  try {
    const actor = await requireRole("ADMIN");
    const session = await updateSession(actor, {
      sessionId: getFormString(formData, "sessionId"),
      classId: getFormString(formData, "classId"),
      termId: getFormString(formData, "termId"),
      date: getFormString(formData, "date"),
      startTime: getFormString(formData, "startTime"),
      endTime: getFormString(formData, "endTime"),
      capacity: getFormString(formData, "capacity"),
      status: getFormString(formData, "status"),
    });
    revalidatePath(`/admin/sessions/${session.id}`);
    revalidatePath(ROUTES.adminSessions);
    revalidatePath(`/admin/academic-years/${session.academicYearId}`);
    return { successMessage: "Session updated." };
  } catch (error) {
    return toActionFormError(error);
  }
}

export async function createSessionsBulkAction(
  _previousState: ActionFormState,
  formData: FormData,
): Promise<ActionFormState> {
  try {
    const actor = await requireRole("ADMIN");
    const slotStarts = formData
      .getAll("slotStart")
      .filter((value): value is string => typeof value === "string");
    const slotEnds = formData
      .getAll("slotEnd")
      .filter((value): value is string => typeof value === "string");
    const timeSlots = slotStarts.map((startTime, index) => ({
      startTime,
      endTime: slotEnds[index] ?? "",
    }));
    const weekdays = formData
      .getAll("weekdays")
      .filter((value): value is string => typeof value === "string");

    const academicYearId = getFormString(formData, "academicYearId");
    await createSessionsBulk(actor, {
      academicYearId,
      classId: getFormString(formData, "classId"),
      termId: getFormString(formData, "termId"),
      startDate: getFormString(formData, "startDate"),
      endDate: getFormString(formData, "endDate"),
      weekdays,
      timeSlots,
      capacity: getFormString(formData, "capacity"),
      status: getFormString(formData, "status"),
    });

    revalidatePath(ROUTES.adminSessions);
    revalidatePath(`/admin/academic-years/${academicYearId}`);
    revalidatePath(ROUTES.adminAvailability);
    redirect(`/admin/sessions?academicYearId=${academicYearId}`);
  } catch (error) {
    return toActionFormError(error);
  }
}
