import { describe, expect, it } from "vitest";
import {
  getDefaultRouteForRoles,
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
});
