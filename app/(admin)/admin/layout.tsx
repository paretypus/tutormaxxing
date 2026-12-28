import type { ReactNode } from "react";
import { AppShell } from "@/components/navigation/app-shell";
import { requireRoleForPage } from "@/src/shared/auth/page-guards";
import { ROUTES } from "@/src/shared/navigation/routes";

export default async function AdminLayout({ children }: { children: ReactNode }) {
  const actor = await requireRoleForPage("ADMIN");

  return (
    <AppShell
      actor={actor}
      nav={[
        { href: ROUTES.adminDashboard, label: "Dashboard" },
        { href: ROUTES.adminAcademicYears, label: "Academic Years" },
        { href: ROUTES.adminSessions, label: "Sessions" },
        { href: ROUTES.adminTutors, label: "Tutors" },
        { href: ROUTES.adminStudents, label: "Students" },
        { href: ROUTES.adminAvailability, label: "Availability" },
        { href: ROUTES.adminPairings, label: "Pairings" },
        { href: ROUTES.adminAttendance, label: "Attendance & Notes" },
        { href: ROUTES.adminChangeRequests, label: "Change Requests" },
        { href: ROUTES.adminUsers, label: "Users" },
      ]}
    >
      {children}
    </AppShell>
  );
}
