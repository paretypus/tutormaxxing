import { hasRole, type ActorLike } from "@/src/modules/identity/domain/roles";
import { ForbiddenError } from "@/src/shared/errors/app-error";

export interface YearAccessActor extends ActorLike {
  id: string;
}

export interface YearLike {
  id: string;
  status: string;
}

export interface YearParticipation {
  tutor: boolean;
  student: boolean;
}

export function canAccessAcademicYear(
  actor: YearAccessActor,
  participation: YearParticipation,
): boolean {
  if (hasRole(actor, "ADMIN")) {
    return true;
  }
  if (hasRole(actor, "TUTOR") && participation.tutor) {
    return true;
  }
  if (hasRole(actor, "STUDENT") && participation.student) {
    return true;
  }
  return false;
}

export function assertCanWriteAcademicYear(
  actor: YearAccessActor,
  year: YearLike,
  participation: YearParticipation,
): void {
  if (hasRole(actor, "ADMIN")) {
    return;
  }

  if (!canAccessAcademicYear(actor, participation)) {
    throw new ForbiddenError("You do not have access to this academic year");
  }

  if (year.status !== "ACTIVE") {
    throw new ForbiddenError("Historical academic years are read-only");
  }
}
