import { describe, expect, it } from "vitest";
import { EnvValidationError, parseEnv } from "@/src/config/env";

const validRawEnv = {
  NODE_ENV: "test",
  APP_URL: "http://localhost:3000",
  APP_TIMEZONE: "Asia/Hong_Kong",
  DATABASE_URL: "postgresql://user:pass@localhost:5432/shine_test?schema=public",
  AUTH_SECRET: "a".repeat(32),
  LOG_LEVEL: "silent",
};

describe("parseEnv", () => {
  it("accepts a valid environment and applies defaults", () => {
    const env = parseEnv({
      DATABASE_URL: validRawEnv.DATABASE_URL,
      AUTH_SECRET: validRawEnv.AUTH_SECRET,
    });

    expect(env).toMatchObject({
      NODE_ENV: "development",
      APP_URL: "http://localhost:3000",
      APP_TIMEZONE: "Asia/Hong_Kong",
      LOG_LEVEL: "info",
    });
  });

  it("accepts a fully specified environment", () => {
    const env = parseEnv(validRawEnv);
    expect(env.NODE_ENV).toBe("test");
    expect(env.LOG_LEVEL).toBe("silent");
  });

  it("rejects missing DATABASE_URL", () => {
    expect(() => parseEnv({ AUTH_SECRET: validRawEnv.AUTH_SECRET })).toThrowError(
      EnvValidationError,
    );
  });

  it("rejects weak or missing AUTH_SECRET", () => {
    expect(() =>
      parseEnv({ DATABASE_URL: validRawEnv.DATABASE_URL, AUTH_SECRET: "short" }),
    ).toThrowError(/AUTH_SECRET/);
  });

  it("rejects invalid APP_URL and LOG_LEVEL", () => {
    expect(() =>
      parseEnv({ ...validRawEnv, APP_URL: "not-a-url", LOG_LEVEL: "verbose" }),
    ).toThrowError(EnvValidationError);
  });

  it("treats empty optional values as undefined", () => {
    const env = parseEnv({ ...validRawEnv, EMAIL_PROVIDER: "" });
    expect(env.EMAIL_PROVIDER).toBeUndefined();
  });
});
