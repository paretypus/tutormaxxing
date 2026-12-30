import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { LoginForm } from "@/components/auth/login-form";
import { getDefaultRouteForRoles } from "@/src/modules/identity/domain/roles";
import { getCurrentActor } from "@/src/shared/auth/current-actor";
import { sanitizeCallbackUrl } from "@/src/shared/auth/safe-redirect";

export const metadata: Metadata = {
  title: "Sign in",
};

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ callbackUrl?: string | string[] }>;
}) {
  const actor = await getCurrentActor();
  if (actor) {
    redirect(getDefaultRouteForRoles(actor.roles));
  }

  const params = await searchParams;
  const rawCallbackUrl = Array.isArray(params.callbackUrl)
    ? params.callbackUrl[0]
    : params.callbackUrl;
  const callbackUrl = sanitizeCallbackUrl(rawCallbackUrl);

  return (
    <main className="login-screen">
      <div className="login">
        <p className="login-brand">SHINE Tutoring</p>
        <h1>Sign in</h1>
        <p className="login-help">Use the account a SHINE administrator created for you.</p>
        <LoginForm callbackUrl={callbackUrl} />
      </div>
    </main>
  );
}
