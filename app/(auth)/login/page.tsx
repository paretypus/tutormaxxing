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
    <main className="flex min-h-dvh items-center justify-center bg-shine-mist px-4 py-12">
      <div className="w-full max-w-md rounded-3xl border border-shine-sky bg-white p-8 shadow-sm">
        <span className="inline-flex items-center rounded-full bg-shine-yellow px-3 py-1 text-xs font-semibold tracking-wide text-shine-charcoal">
          SHINE Tutoring
        </span>
        <h1 className="mt-5 text-2xl font-bold tracking-tight text-shine-royal">Sign in</h1>
        <p className="mt-2 text-sm text-shine-charcoal/70">
          Use the account created for you by a SHINE administrator.
        </p>
        <div className="mt-6">
          <LoginForm callbackUrl={callbackUrl} />
        </div>
      </div>
    </main>
  );
}
