import { redirect } from "next/navigation";
import {
  getDefaultRouteForRoles,
  hasRole,
  type RoleCode,
} from "@/src/modules/identity/domain/roles";
import { getCurrentActor, type AuthenticatedActor } from "./current-actor";

export async function requireActorForPage(): Promise<AuthenticatedActor> {
  const actor = await getCurrentActor();
  if (!actor) {
    redirect("/login");
  }
  return actor;
}

export async function requireRoleForPage(role: RoleCode): Promise<AuthenticatedActor> {
  const actor = await requireActorForPage();
  if (!hasRole(actor, role)) {
    redirect(getDefaultRouteForRoles(actor.roles));
  }
  return actor;
}
