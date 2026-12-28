import { NextResponse } from "next/server";
import { getEnv } from "@/src/config/env";

export const dynamic = "force-dynamic";

export function GET() {
  const env = getEnv();
  return NextResponse.json({
    status: "ok",
    timezone: env.APP_TIMEZONE,
  });
}
