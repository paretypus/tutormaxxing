"use server";

import { revalidatePath } from "next/cache";
import { saveTutorSessionLog, type SessionLogEntryInput } from "@/src/modules/attendance";
import { requireRole } from "@/src/shared/auth/current-actor";
import { toActionFormError } from "@/src/shared/forms/validation";
import type { ActionFormState } from "@/src/shared/forms/types";
import { ROUTES } from "@/src/shared/navigation/routes";

export async function saveTutorSessionLogAction(input: {
  sessionId: string;
  entries: SessionLogEntryInput[];
}): Promise<ActionFormState> {
  try {
    const actor = await requireRole("TUTOR");
    const result = await saveTutorSessionLog(actor, input);

    revalidatePath(`/tutor/sessions/${input.sessionId}`);
    revalidatePath(`/tutor/sessions/${input.sessionId}/log`);
    revalidatePath(ROUTES.tutorDashboard);
    revalidatePath(ROUTES.tutorUpcomingSessions);
    revalidatePath(ROUTES.tutorPastSessions);
    revalidatePath(ROUTES.adminAttendance);
    revalidatePath(`/admin/sessions/${input.sessionId}`);
    revalidatePath(ROUTES.studentDashboard);
    revalidatePath(ROUTES.studentSessions);
    revalidatePath(ROUTES.studentAttendance);

    let message = "Session log saved.";
    if (result.missingNotesCount > 0) {
      message += ` Notes required for ${result.missingNotesCount} student log${
        result.missingNotesCount === 1 ? "" : "s"
      }.`;
    }
    if (result.activatedStudentNames.length > 0) {
      message += ` Moved to Active: ${result.activatedStudentNames.join(", ")}.`;
    }
    return { successMessage: message };
  } catch (error) {
    return toActionFormError(error);
  }
}
