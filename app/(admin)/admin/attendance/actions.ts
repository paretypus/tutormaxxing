"use server";

import { revalidatePath } from "next/cache";
import { addAdminSessionNote, overrideAttendanceAsAdmin } from "@/src/modules/attendance";
import { requireRole } from "@/src/shared/auth/current-actor";
import { toActionFormError } from "@/src/shared/forms/validation";
import type { ActionFormState } from "@/src/shared/forms/types";
import { ROUTES } from "@/src/shared/navigation/routes";

function revalidateAttendancePaths(sessionId: string): void {
  revalidatePath(`/admin/sessions/${sessionId}`);
  revalidatePath(ROUTES.adminAttendance);
  revalidatePath(`/tutor/sessions/${sessionId}`);
  revalidatePath(`/tutor/sessions/${sessionId}/log`);
  revalidatePath(ROUTES.tutorDashboard);
  revalidatePath(ROUTES.tutorUpcomingSessions);
  revalidatePath(ROUTES.tutorPastSessions);
  revalidatePath(ROUTES.studentDashboard);
  revalidatePath(ROUTES.studentSessions);
  revalidatePath(ROUTES.studentAttendance);
}

export async function overrideAttendanceAbsentAction(input: {
  sessionId: string;
  studentEnrolmentId: string;
}): Promise<ActionFormState> {
  try {
    const actor = await requireRole("ADMIN");
    await overrideAttendanceAsAdmin(actor, input);
    revalidateAttendancePaths(input.sessionId);
    return { successMessage: "Student marked absent (admin override)." };
  } catch (error) {
    return toActionFormError(error);
  }
}

export async function addAdminSessionNoteAction(input: {
  sessionId: string;
  content: string;
}): Promise<ActionFormState> {
  try {
    const actor = await requireRole("ADMIN");
    await addAdminSessionNote(actor, input);
    revalidatePath(`/admin/sessions/${input.sessionId}`);
    return { successMessage: "Admin note added." };
  } catch (error) {
    return toActionFormError(error);
  }
}
