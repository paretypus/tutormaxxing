import type { ReactNode } from "react";
import { AppShell } from "@/components/navigation/app-shell";
import { requireRoleForPage } from "@/src/shared/auth/page-guards";
import { ROUTES } from "@/src/shared/navigation/routes";

export default async function TutorLayout({ children }: { children: ReactNode }) {
  const actor = await requireRoleForPage("TUTOR");

  const nav = [
    { href: ROUTES.tutorDashboard, label: "Home", icon: "home" as const },
    { href: ROUTES.tutorAvailability, label: "Availability", icon: "days" as const },
    { href: ROUTES.tutorUpcomingSessions, label: "Upcoming Sessions", icon: "calendar" as const },
    { href: ROUTES.tutorPastSessions, label: "Past Sessions", icon: "book" as const },
    { href: ROUTES.tutorChangeRequests, label: "Change Requests", icon: "inbox" as const },
  ];

  return (
    <AppShell
      actor={actor}
      nav={nav}
      phoneNav={[
        { href: ROUTES.tutorDashboard, label: "Home", icon: "home" },
        { href: ROUTES.tutorAvailability, label: "My days", icon: "days" },
        { href: ROUTES.tutorUpcomingSessions, label: "Sessions", icon: "calendar" },
      ]}
    >
      {children}
    </AppShell>
  );
}
