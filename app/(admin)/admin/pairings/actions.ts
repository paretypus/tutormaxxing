"use server";

import { revalidatePath } from "next/cache";
import {
  assignConfirmedPairing,
  confirmPairings,
  removeConfirmedPairing,
  savePairingDraft,
  type PairingAssignmentInput,
} from "@/src/modules/pairings";
import { requireRole } from "@/src/shared/auth/current-actor";
import { toActionFormError } from "@/src/shared/forms/validation";
import type { ActionFormState } from "@/src/shared/forms/types";
import { ROUTES } from "@/src/shared/navigation/routes";

function revalidatePairingPaths(sessionId: string): void {
  revalidatePath(ROUTES.adminPairings);
  revalidatePath(`/admin/sessions/${sessionId}/pairings`);
  revalidatePath(`/admin/sessions/${sessionId}`);
}

export async function savePairingDraftAction(input: {
  sessionId: string;
  assignments: PairingAssignmentInput[];
}): Promise<ActionFormState> {
  try {
    const actor = await requireRole("ADMIN");
    await savePairingDraft(actor, input);
    revalidatePairingPaths(input.sessionId);
    return { successMessage: "Draft saved." };
  } catch (error) {
    return toActionFormError(error);
  }
}

export async function confirmPairingsAction(input: {
  sessionId: string;
  assignments: PairingAssignmentInput[];
}): Promise<ActionFormState> {
  try {
    const actor = await requireRole("ADMIN");
    await confirmPairings(actor, input);
    revalidatePairingPaths(input.sessionId);
    return { successMessage: "Pairings confirmed." };
  } catch (error) {
    return toActionFormError(error);
  }
}

export async function assignConfirmedPairingAction(input: {
  sessionId: string;
  studentEnrolmentId: string;
  tutorProfileId: string;
}): Promise<ActionFormState> {
  try {
    const actor = await requireRole("ADMIN");
    await assignConfirmedPairing(actor, input);
    revalidatePairingPaths(input.sessionId);
    return { successMessage: "Pairing updated." };
  } catch (error) {
    return toActionFormError(error);
  }
}

export async function removeConfirmedPairingAction(input: {
  sessionId: string;
  studentEnrolmentId: string;
}): Promise<ActionFormState> {
  try {
    const actor = await requireRole("ADMIN");
    await removeConfirmedPairing(actor, input);
    revalidatePairingPaths(input.sessionId);
    return { successMessage: "Pairing removed." };
  } catch (error) {
    return toActionFormError(error);
  }
}
