import { z } from "zod";

const optionalNonEmptyString = z.preprocess(
  (value) => (typeof value === "string" && value.trim() === "" ? undefined : value),
  z.string().min(1).optional(),
);

export const envSchema = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  APP_URL: z.string().url().default("http://localhost:3000"),
  APP_TIMEZONE: z.string().min(1).default("Asia/Hong_Kong"),
  DATABASE_URL: z.string().min(1),
  AUTH_SECRET: z.string().min(32),
  EMAIL_PROVIDER: optionalNonEmptyString,
  EMAIL_FROM: optionalNonEmptyString,
  EMAIL_API_KEY: optionalNonEmptyString,
  WEB_PUSH_PUBLIC_KEY: optionalNonEmptyString,
  WEB_PUSH_PRIVATE_KEY: optionalNonEmptyString,
  WEB_PUSH_SUBJECT: optionalNonEmptyString,
  JOB_QUEUE_DATABASE_URL: optionalNonEmptyString,
  SEED_ADMIN_EMAIL: optionalNonEmptyString,
  SEED_ADMIN_PASSWORD: optionalNonEmptyString,
  LOG_LEVEL: z.enum(["fatal", "error", "warn", "info", "debug", "trace", "silent"]).default("info"),
});

export type Env = z.infer<typeof envSchema>;

export class EnvValidationError extends Error {
  readonly issues: z.ZodIssue[];

  constructor(issues: z.ZodIssue[]) {
    const summary = issues.map((issue) => `${issue.path.join(".") || "(root)"}: ${issue.message}`);
    super(`Invalid environment configuration:\n${summary.join("\n")}`);
    this.name = "EnvValidationError";
    this.issues = issues;
  }
}

export function parseEnv(raw: Record<string, string | undefined> = process.env): Env {
  const result = envSchema.safeParse(raw);
  if (!result.success) {
    throw new EnvValidationError(result.error.issues);
  }
  return result.data;
}

let cachedEnv: Env | undefined;

export function getEnv(): Env {
  cachedEnv ??= parseEnv();
  return cachedEnv;
}

export function resetEnvCacheForTests(): void {
  cachedEnv = undefined;
}
