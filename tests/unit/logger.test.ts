import { describe, expect, it } from "vitest";
import { Writable } from "node:stream";
import pino from "pino";
import { REDACTED_PATHS } from "@/src/shared/logging/logger";

function captureLog(payload: Record<string, unknown>): Record<string, unknown> {
  let output = "";
  const stream = new Writable({
    write(chunk, _encoding, callback) {
      output += chunk.toString();
      callback();
    },
  });
  const logger = pino({ redact: { paths: REDACTED_PATHS, censor: "[redacted]" } }, stream);
  logger.info(payload, "test message");
  return JSON.parse(output) as Record<string, unknown>;
}

describe("logger redaction", () => {
  it("redacts sensitive fields", () => {
    const log = captureLog({
      password: "hunter2",
      passwordHash: "hash",
      token: "abc",
      headers: { authorization: "Bearer x", cookie: "sid=1" },
      safe: "visible",
    });

    expect(log.password).toBe("[redacted]");
    expect(log.passwordHash).toBe("[redacted]");
    expect(log.token).toBe("[redacted]");
    expect(log.headers).toEqual({
      authorization: "[redacted]",
      cookie: "[redacted]",
    });
    expect(log.safe).toBe("visible");
  });
});
