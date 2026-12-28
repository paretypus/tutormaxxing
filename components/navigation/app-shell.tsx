import Link from "next/link";
import type { ReactNode } from "react";
import { logoutAction } from "@/app/(auth)/actions";
import { getDefaultRouteForRoles, ROLE_LABELS } from "@/src/modules/identity/domain/roles";
import type { AuthenticatedActor } from "@/src/shared/auth/current-actor";
import type { AppRoute } from "@/src/shared/navigation/routes";

export interface NavItem {
  href: AppRoute;
  label: string;
}

export function AppShell({
  actor,
  nav,
  children,
}: {
  actor: AuthenticatedActor;
  nav: NavItem[];
  children: ReactNode;
}) {
  const homeHref = getDefaultRouteForRoles(actor.roles);

  return (
    <div className="min-h-dvh bg-shine-mist">
      <header className="border-b border-shine-sky bg-white">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6">
          <Link href={homeHref} className="text-lg font-bold text-shine-royal">
            SHINE Tutoring
          </Link>
          <div className="flex items-center gap-3">
            <div className="text-right">
              <p className="text-sm font-medium text-shine-charcoal">{actor.displayName}</p>
              <p className="text-xs text-shine-charcoal/60">
                {actor.roles.map((role) => ROLE_LABELS[role]).join(", ")}
              </p>
            </div>
            <form action={logoutAction}>
              <button
                type="submit"
                className="rounded-lg border border-shine-charcoal/20 px-3 py-1.5 text-sm font-medium text-shine-charcoal transition hover:bg-shine-mist"
              >
                Sign out
              </button>
            </form>
          </div>
        </div>
        {nav.length > 0 ? (
          <nav
            aria-label="Primary"
            className="mx-auto flex max-w-6xl gap-1 overflow-x-auto px-4 pb-2 sm:px-6"
          >
            {nav.map((item) => (
              <Link
                key={item.href}
                href={item.href}
                className="rounded-lg px-3 py-1.5 text-sm font-medium whitespace-nowrap text-shine-royal transition hover:bg-shine-sky/50"
              >
                {item.label}
              </Link>
            ))}
          </nav>
        ) : null}
      </header>
      <main className="mx-auto max-w-6xl px-4 py-6 sm:px-6">{children}</main>
    </div>
  );
}
