import type { ReactNode } from "react";
import { AppShell } from "@/components/navigation/app-shell";
import { requireRoleForPage } from "@/src/shared/auth/page-guards";
import { ROUTES } from "@/src/shared/navigation/routes";

export default async function StudentLayout({ children }: { children: ReactNode }) {
  const actor = await requireRoleForPage("STUDENT");

  const nav = [
    { href: ROUTES.studentDashboard, label: "Home", icon: "home" as const },
    { href: ROUTES.studentAcademicYears, label: "My Academic Years", icon: "book" as const },
    { href: ROUTES.studentSessions, label: "My Sessions", icon: "calendar" as const },
    { href: ROUTES.studentAttendance, label: "My Attendance", icon: "check" as const },
  ];

  return (
    <AppShell
      actor={actor}
      nav={nav}
      phoneNav={[
        { href: ROUTES.studentDashboard, label: "Home", icon: "home" },
        { href: ROUTES.studentSessions, label: "Sessions", icon: "calendar" },
        { href: ROUTES.studentAttendance, label: "Attendance", icon: "check" },
      ]}
    >
      {children}
    </AppShell>
  );
}
