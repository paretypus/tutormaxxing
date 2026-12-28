export const ROLE_CODES = ["ADMIN", "TUTOR", "STUDENT"] as const;

export type RoleCode = (typeof ROLE_CODES)[number];

export interface ActorLike {
  roles: readonly RoleCode[];
}

export const ROLE_LABELS: Record<RoleCode, string> = {
  ADMIN: "Admin",
  TUTOR: "Tutor",
  STUDENT: "Student",
};

export function isRoleCode(value: string): value is RoleCode {
  return (ROLE_CODES as readonly string[]).includes(value);
}

export function hasRole(actor: ActorLike, role: RoleCode): boolean {
  return actor.roles.includes(role);
}

export function hasAnyRole(actor: ActorLike, roles: readonly RoleCode[]): boolean {
  return roles.some((role) => hasRole(actor, role));
}

export type DefaultRoute = "/admin/dashboard" | "/tutor/dashboard" | "/student/dashboard" | "/";

export function getDefaultRouteForRoles(roles: readonly RoleCode[]): DefaultRoute {
  if (roles.includes("ADMIN")) return "/admin/dashboard";
  if (roles.includes("TUTOR")) return "/tutor/dashboard";
  if (roles.includes("STUDENT")) return "/student/dashboard";
  return "/";
}
