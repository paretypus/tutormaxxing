import { describe, expect, it } from "vitest";
import { sanitizeCallbackUrl } from "@/src/shared/auth/safe-redirect";

describe("sanitizeCallbackUrl", () => {
  it("keeps relative application paths", () => {
    expect(sanitizeCallbackUrl("/admin/dashboard")).toBe("/admin/dashboard");
    expect(sanitizeCallbackUrl("/admin/users?tab=recent")).toBe("/admin/users?tab=recent");
  });

  it("falls back to root for external or malformed URLs", () => {
    expect(sanitizeCallbackUrl("https://evil.example")).toBe("/");
    expect(sanitizeCallbackUrl("//evil.example")).toBe("/");
    expect(sanitizeCallbackUrl("/\\evil.example")).toBe("/");
    expect(sanitizeCallbackUrl(undefined)).toBe("/");
    expect(sanitizeCallbackUrl(null)).toBe("/");
    expect(sanitizeCallbackUrl(42)).toBe("/");
  });
});
