import type { ReactNode } from "react";
import { AppShell } from "@/components/navigation/app-shell";
import { requireRoleForPage } from "@/src/shared/auth/page-guards";
import { ROUTES } from "@/src/shared/navigation/routes";

export default async function AdminLayout({ children }: { children: ReactNode }) {
  const actor = await requireRoleForPage("ADMIN");

  const nav = [
    { href: ROUTES.adminDashboard, label: "Home", icon: "home" as const },
    { href: ROUTES.adminAcademicYears, label: "Academic Years", icon: "book" as const },
    { href: ROUTES.adminSessions, label: "Sessions", icon: "calendar" as const },
    { href: ROUTES.adminTutors, label: "Tutors", icon: "users" as const },
    { href: ROUTES.adminStudents, label: "Students", icon: "user" as const },
    { href: ROUTES.adminAvailability, label: "Availability", icon: "days" as const },
    { href: ROUTES.adminPairings, label: "Pairings", icon: "pair" as const },
    { href: ROUTES.adminAttendance, label: "Attendance & Notes", icon: "check" as const },
    { href: ROUTES.adminChangeRequests, label: "Change Requests", icon: "inbox" as const },
    { href: ROUTES.adminUsers, label: "Users", icon: "user" as const },
  ];

  return (
    <AppShell
      actor={actor}
      nav={nav}
      phoneNav={[
        { href: ROUTES.adminDashboard, label: "Home", icon: "home" },
        { href: ROUTES.adminSessions, label: "Sessions", icon: "calendar" },
        { href: ROUTES.adminStudents, label: "Students", icon: "user" },
      ]}
    >
      {children}
    </AppShell>
  );
}
