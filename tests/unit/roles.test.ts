import { describe, expect, it } from "vitest";
import {
  getDefaultRouteForRoles,
  getRoleWorkspaces,
  getWorkspaceRoleFromPath,
  hasAnyRole,
  hasRole,
  isRoleCode,
} from "@/src/modules/identity/domain/roles";

describe("role helpers", () => {
  it("recognizes valid role codes", () => {
    expect(isRoleCode("ADMIN")).toBe(true);
    expect(isRoleCode("TUTOR")).toBe(true);
    expect(isRoleCode("STUDENT")).toBe(true);
    expect(isRoleCode("SUPERUSER")).toBe(false);
    expect(isRoleCode("admin")).toBe(false);
  });

  it("checks single and multiple roles", () => {
    const adminTutor = { roles: ["ADMIN", "TUTOR"] as const };
    expect(hasRole(adminTutor, "ADMIN")).toBe(true);
    expect(hasRole(adminTutor, "STUDENT")).toBe(false);
    expect(hasAnyRole(adminTutor, ["STUDENT", "TUTOR"])).toBe(true);
    expect(hasAnyRole(adminTutor, ["STUDENT"])).toBe(false);
  });

  it("chooses the default route with admin precedence", () => {
    expect(getDefaultRouteForRoles(["ADMIN", "TUTOR"])).toBe("/admin/dashboard");
    expect(getDefaultRouteForRoles(["TUTOR", "STUDENT"])).toBe("/tutor/dashboard");
    expect(getDefaultRouteForRoles(["STUDENT"])).toBe("/student/dashboard");
    expect(getDefaultRouteForRoles([])).toBe("/");
  });

  it("lists role workspaces in Admin, Tutor, Student order", () => {
    expect(getRoleWorkspaces(["TUTOR", "ADMIN"])).toEqual([
      { role: "ADMIN", href: "/admin/dashboard", label: "Admin" },
      { role: "TUTOR", href: "/tutor/dashboard", label: "Tutor" },
    ]);
    expect(getRoleWorkspaces(["STUDENT"])).toEqual([
      { role: "STUDENT", href: "/student/dashboard", label: "Student" },
    ]);
  });

  it("reads the current workspace from the path", () => {
    expect(getWorkspaceRoleFromPath("/admin/users")).toBe("ADMIN");
    expect(getWorkspaceRoleFromPath("/tutor/availability")).toBe("TUTOR");
    expect(getWorkspaceRoleFromPath("/student/sessions")).toBe("STUDENT");
    expect(getWorkspaceRoleFromPath("/login")).toBeNull();
  });
});
