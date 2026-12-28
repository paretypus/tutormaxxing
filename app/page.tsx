import Link from "next/link";
import { redirect } from "next/navigation";
import { getDefaultRouteForRoles } from "@/src/modules/identity/domain/roles";
import { getCurrentActor } from "@/src/shared/auth/current-actor";
import { ROUTES } from "@/src/shared/navigation/routes";

export default async function HomePage() {
  const actor = await getCurrentActor();
  if (actor) {
    redirect(getDefaultRouteForRoles(actor.roles));
  }

  return (
    <main className="min-h-dvh bg-shine-mist">
      <div className="mx-auto flex min-h-dvh max-w-3xl flex-col justify-center px-6 py-16">
        <div className="rounded-3xl border border-shine-sky bg-white p-8 shadow-sm sm:p-12">
          <span className="inline-flex items-center rounded-full bg-shine-yellow px-3 py-1 text-xs font-semibold tracking-wide text-shine-charcoal">
            Programme management
          </span>
          <h1 className="mt-6 text-4xl font-bold tracking-tight text-shine-royal sm:text-5xl">
            SHINE Tutoring
          </h1>
          <p className="mt-4 max-w-xl text-base leading-7 text-shine-charcoal/80 sm:text-lg">
            Coordinate academic years, sessions, tutor availability, pairings, attendance, notes and
            schedule changes in one place.
          </p>
          <div className="mt-8">
            <Link
              href={ROUTES.login}
              className="inline-flex items-center rounded-lg bg-shine-royal px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-shine-royal-dark"
            >
              Sign in
            </Link>
          </div>
        </div>
      </div>
    </main>
  );
}
