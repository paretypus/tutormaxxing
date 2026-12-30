import Link from "next/link";
import type { ReactNode } from "react";
import { logoutAction } from "@/app/(auth)/actions";
import { DesktopNav, PhoneNav, type NavItem } from "@/components/navigation/app-nav";
import { getDefaultRouteForRoles, ROLE_LABELS } from "@/src/modules/identity/domain/roles";
import type { AuthenticatedActor } from "@/src/shared/auth/current-actor";

export type { NavItem };

export function AppShell({
  actor,
  nav,
  phoneNav,
  children,
}: {
  actor: AuthenticatedActor;
  nav: NavItem[];
  phoneNav: NavItem[];
  children: ReactNode;
}) {
  const homeHref = getDefaultRouteForRoles(actor.roles);

  return (
    <div className="app-shell">
      <aside className="app-sidebar">
        <Link href={homeHref} className="app-brand">
          SHINE Tutoring
        </Link>
        <p className="app-who" style={{ margin: "10px 8px 0" }}>
          {actor.displayName}
          <br />
          {actor.roles.map((role) => ROLE_LABELS[role]).join(", ")}
        </p>
        <DesktopNav nav={nav} />
        <form action={logoutAction} style={{ margin: "16px 8px 0" }}>
          <button type="submit" className="btn btn-soft">
            Sign out
          </button>
        </form>
      </aside>
      <div>
        <header className="app-top">
          <Link href={homeHref} className="app-brand">
            SHINE
          </Link>
          <span className="app-who">{actor.displayName}</span>
        </header>
        <main className="app-main">{children}</main>
      </div>
      <PhoneNav nav={nav} phoneNav={phoneNav} />
    </div>
  );
}
