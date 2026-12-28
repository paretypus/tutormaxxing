import pino, { type Logger, type LoggerOptions } from "pino";
import { getEnv } from "@/src/config/env";

export const REDACTED_PATHS = [
  "password",
  "passwordHash",
  "token",
  "secret",
  "authSecret",
  "apiKey",
  "keys",
  "authorization",
  "cookie",
  "headers.authorization",
  "headers.cookie",
  "req.headers.authorization",
  "req.headers.cookie",
];

export function createLogger(options: LoggerOptions = {}): Logger {
  return pino({
    level: options.level ?? getEnv().LOG_LEVEL,
    redact: {
      paths: REDACTED_PATHS,
      censor: "[redacted]",
    },
    base: {
      service: "shine-tutoring",
      env: getEnv().NODE_ENV,
    },
    ...options,
  });
}

let logger: Logger | undefined;

export function getLogger(): Logger {
  logger ??= createLogger();
  return logger;
}

export function resetLoggerForTests(): void {
  logger = undefined;
}
