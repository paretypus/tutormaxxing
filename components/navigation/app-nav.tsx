"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { logoutAction } from "@/app/(auth)/actions";
import { NavIcon, type NavIconName } from "@/components/navigation/nav-icon";
import type { AppRoute } from "@/src/shared/navigation/routes";

export interface NavItem {
  href: AppRoute;
  label: string;
  icon: NavIconName;
}

function isCurrent(pathname: string, href: string): boolean {
  return pathname === href || pathname.startsWith(`${href}/`);
}

export function DesktopNav({ nav }: { nav: NavItem[] }) {
  const pathname = usePathname();

  return (
    <nav className="app-nav" aria-label="Primary" style={{ marginTop: 16 }}>
      {nav.map((item) => (
        <Link
          key={item.href}
          href={item.href}
          aria-current={isCurrent(pathname, item.href) ? "page" : undefined}
        >
          <NavIcon name={item.icon} />
          {item.label}
        </Link>
      ))}
    </nav>
  );
}

export function PhoneNav({
  nav,
  phoneNav,
}: {
  nav: NavItem[];
  phoneNav: NavItem[];
}) {
  const pathname = usePathname();
  const [moreOpen, setMoreOpen] = useState(false);
  const phoneHrefs = new Set(phoneNav.map((item) => item.href));
  const moreItems = nav.filter((item) => !phoneHrefs.has(item.href));
  const moreCurrent = moreItems.some((item) => isCurrent(pathname, item.href));

  return (
    <>
      {moreOpen ? (
        <>
          <button
            type="button"
            className="app-more-scrim"
            aria-label="Close more"
            onClick={() => setMoreOpen(false)}
          />
          <div className="app-more">
            <nav className="app-nav" aria-label="More">
              {moreItems.map((item) => (
                <Link
                  key={item.href}
                  href={item.href}
                  aria-current={isCurrent(pathname, item.href) ? "page" : undefined}
                  onClick={() => setMoreOpen(false)}
                >
                  <NavIcon name={item.icon} />
                  {item.label}
                </Link>
              ))}
            </nav>
            <form action={logoutAction}>
              <button type="submit" className="btn btn-soft">
                Sign out
              </button>
            </form>
          </div>
        </>
      ) : null}
      <nav className="app-phone-nav" aria-label="Primary">
        {phoneNav.map((item) => (
          <Link
            key={item.href}
            href={item.href}
            aria-current={!moreOpen && isCurrent(pathname, item.href) ? "page" : undefined}
            onClick={() => setMoreOpen(false)}
          >
            <NavIcon name={item.icon} />
            {item.label}
          </Link>
        ))}
        <button
          type="button"
          aria-expanded={moreOpen}
          aria-current={moreCurrent ? "page" : undefined}
          onClick={() => setMoreOpen((open) => !open)}
        >
          <NavIcon name="more" />
          More
        </button>
      </nav>
    </>
  );
}
