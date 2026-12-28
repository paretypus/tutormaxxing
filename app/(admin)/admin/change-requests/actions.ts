"use server";

import { revalidatePath } from "next/cache";
import { reviewChangeRequest, updateRiskFlagStatus } from "@/src/modules/change-requests";
import { requireRole } from "@/src/shared/auth/current-actor";
import { toActionFormError } from "@/src/shared/forms/validation";
import type { ActionFormState } from "@/src/shared/forms/types";
import { ROUTES } from "@/src/shared/navigation/routes";

function revalidateChangeRequestPaths(): void {
  revalidatePath(ROUTES.adminChangeRequests);
  revalidatePath(ROUTES.adminAvailability);
  revalidatePath(ROUTES.adminSessions);
  revalidatePath(ROUTES.adminAttendance);
  revalidatePath(ROUTES.tutorChangeRequests);
  revalidatePath(ROUTES.tutorAvailability);
  revalidatePath(ROUTES.tutorUpcomingSessions);
  revalidatePath(ROUTES.tutorPastSessions);
  revalidatePath(ROUTES.tutorDashboard);
  revalidatePath(ROUTES.studentDashboard);
  revalidatePath(ROUTES.studentSessions);
}

export async function reviewChangeRequestAction(input: {
  requestId: string;
  decision: "APPROVE" | "REJECT";
  adminNote?: string;
}): Promise<ActionFormState> {
  try {
    const actor = await requireRole("ADMIN");
    const result = await reviewChangeRequest(actor, input);
    revalidateChangeRequestPaths();
    if (result.status === "APPROVED" && result.removedAssignments > 0) {
      return {
        successMessage: `Request approved. Removed ${result.removedAssignments} session pairing${
          result.removedAssignments === 1 ? "" : "s"
        } on that date.`,
      };
    }
    return {
      successMessage: result.status === "APPROVED" ? "Request approved." : "Request rejected.",
    };
  } catch (error) {
    return toActionFormError(error);
  }
}

export async function updateRiskFlagStatusAction(input: {
  flagId: string;
  status: "REVIEWED" | "RESOLVED";
}): Promise<ActionFormState> {
  try {
    const actor = await requireRole("ADMIN");
    await updateRiskFlagStatus(actor, input);
    revalidateChangeRequestPaths();
    return { successMessage: "Risk flag updated." };
  } catch (error) {
    return toActionFormError(error);
  }
}
