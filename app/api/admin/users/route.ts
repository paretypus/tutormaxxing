import { NextResponse } from "next/server";
import { createUser } from "@/src/modules/identity/application/users";
import { requireAuthenticatedUser } from "@/src/shared/auth/current-actor";
import { errorResponse } from "@/src/shared/http/error-response";

export async function POST(request: Request) {
  try {
    const actor = await requireAuthenticatedUser();

    let body: unknown;
    try {
      body = await request.json();
    } catch {
      return NextResponse.json(
        { error: { code: "VALIDATION_ERROR", message: "Invalid JSON body" } },
        { status: 400 },
      );
    }

    const user = await createUser(actor, body);
    return NextResponse.json({ user }, { status: 201 });
  } catch (error) {
    return errorResponse(error);
  }
}
