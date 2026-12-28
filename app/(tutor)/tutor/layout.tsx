import type { ReactNode } from "react";
import { AppShell } from "@/components/navigation/app-shell";
import { requireRoleForPage } from "@/src/shared/auth/page-guards";
import { ROUTES } from "@/src/shared/navigation/routes";

export default async function TutorLayout({ children }: { children: ReactNode }) {
  const actor = await requireRoleForPage("TUTOR");

  return (
    <AppShell
      actor={actor}
      nav={[
        { href: ROUTES.tutorDashboard, label: "Dashboard" },
        { href: ROUTES.tutorAvailability, label: "Availability" },
        { href: ROUTES.tutorUpcomingSessions, label: "Upcoming Sessions" },
        { href: ROUTES.tutorPastSessions, label: "Past Sessions" },
        { href: ROUTES.tutorChangeRequests, label: "Change Requests" },
      ]}
    >
      {children}
    </AppShell>
  );
}
