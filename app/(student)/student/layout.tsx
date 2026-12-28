import type { ReactNode } from "react";
import { AppShell } from "@/components/navigation/app-shell";
import { requireRoleForPage } from "@/src/shared/auth/page-guards";
import { ROUTES } from "@/src/shared/navigation/routes";

export default async function StudentLayout({ children }: { children: ReactNode }) {
  const actor = await requireRoleForPage("STUDENT");

  return (
    <AppShell
      actor={actor}
      nav={[
        { href: ROUTES.studentDashboard, label: "Dashboard" },
        { href: ROUTES.studentAcademicYears, label: "My Academic Years" },
        { href: ROUTES.studentSessions, label: "My Sessions" },
        { href: ROUTES.studentAttendance, label: "My Attendance" },
      ]}
    >
      {children}
    </AppShell>
  );
}
