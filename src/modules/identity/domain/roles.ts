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

export type RoleHome = Exclude<DefaultRoute, "/">;

export interface RoleWorkspace {
  role: RoleCode;
  href: RoleHome;
  label: string;
}

const ROLE_HOMES: Record<RoleCode, RoleHome> = {
  ADMIN: "/admin/dashboard",
  TUTOR: "/tutor/dashboard",
  STUDENT: "/student/dashboard",
};

export function getDefaultRouteForRoles(roles: readonly RoleCode[]): DefaultRoute {
  if (roles.includes("ADMIN")) return "/admin/dashboard";
  if (roles.includes("TUTOR")) return "/tutor/dashboard";
  if (roles.includes("STUDENT")) return "/student/dashboard";
  return "/";
}

export function getRoleWorkspaces(roles: readonly RoleCode[]): RoleWorkspace[] {
  return ROLE_CODES.filter((role) => roles.includes(role)).map((role) => ({
    role,
    href: ROLE_HOMES[role],
    label: ROLE_LABELS[role],
  }));
}

export function getWorkspaceRoleFromPath(pathname: string): RoleCode | null {
  if (pathname === "/admin" || pathname.startsWith("/admin/")) return "ADMIN";
  if (pathname === "/tutor" || pathname.startsWith("/tutor/")) return "TUTOR";
  if (pathname === "/student" || pathname.startsWith("/student/")) return "STUDENT";
  return null;
}
