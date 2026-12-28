import { NextResponse } from "next/server";
import { toErrorPayload } from "@/src/shared/errors/app-error";
import { getLogger } from "@/src/shared/logging/logger";

export function errorResponse(error: unknown): NextResponse {
  const { status, payload } = toErrorPayload(error);

  if (status >= 500) {
    getLogger().error({ err: error }, "Unhandled request error");
  }

  return NextResponse.json(payload, { status });
}
