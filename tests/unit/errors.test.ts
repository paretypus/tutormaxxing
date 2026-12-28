import { describe, expect, it } from "vitest";
import {
  AppError,
  AuthenticationError,
  ConflictError,
  ForbiddenError,
  NotFoundError,
  ValidationError,
  isAppError,
  toErrorPayload,
} from "@/src/shared/errors/app-error";

describe("AppError hierarchy", () => {
  it("maps each error type to a status and code", () => {
    expect(toErrorPayload(new ValidationError())).toEqual({
      status: 400,
      payload: { error: { code: "VALIDATION_ERROR", message: "Invalid input" } },
    });
    expect(toErrorPayload(new AuthenticationError()).status).toBe(401);
    expect(toErrorPayload(new ForbiddenError()).status).toBe(403);
    expect(toErrorPayload(new NotFoundError()).status).toBe(404);
    expect(toErrorPayload(new ConflictError()).status).toBe(409);
  });

  it("keeps details when provided", () => {
    const result = toErrorPayload(new ValidationError("Bad field", { field: "name" }));
    expect(result.payload.error.details).toEqual({ field: "name" });
  });

  it("does not leak unknown errors", () => {
    const result = toErrorPayload(new Error("database exploded"));
    expect(result).toEqual({
      status: 500,
      payload: { error: { code: "INTERNAL_ERROR", message: "Something went wrong" } },
    });
  });

  it("preserves custom AppError status and code", () => {
    const error = new AppError("Nope", { code: "CUSTOM", status: 418 });
    expect(toErrorPayload(error).status).toBe(418);
    expect(toErrorPayload(error).payload.error.code).toBe("CUSTOM");
  });

  it("isAppError narrows only AppError instances", () => {
    expect(isAppError(new NotFoundError())).toBe(true);
    expect(isAppError(new Error("plain"))).toBe(false);
    expect(isAppError("string")).toBe(false);
  });
});
