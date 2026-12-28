import type { Metadata } from "next";
import Link from "next/link";
import { requireRoleForPage } from "@/src/shared/auth/page-guards";
import { ROUTES } from "@/src/shared/navigation/routes";

export const metadata: Metadata = {
  title: "Admin dashboard",
};

export default async function AdminDashboardPage() {
  const actor = await requireRoleForPage("ADMIN");

  const cards = [
    {
      href: ROUTES.adminAcademicYears,
      title: "Academic years",
      description: "Create years, terms, settings and memberships.",
    },
    {
      href: ROUTES.adminSessions,
      title: "Sessions",
      description: "Schedule and review sessions in list or calendar view.",
    },
    {
      href: ROUTES.adminTutors,
      title: "Tutors",
      description: "Maintain tutor profiles and academic-year participation.",
    },
    {
      href: ROUTES.adminStudents,
      title: "Students",
      description: "Create student profiles and manage year enrolments.",
    },
    {
      href: ROUTES.adminAvailability,
      title: "Availability",
      description: "Track tutor submissions, outstanding responses and commitment.",
    },
    {
      href: ROUTES.adminPairings,
      title: "Pairings",
      description: "Pair students with available tutors per session.",
    },
    {
      href: ROUTES.adminAttendance,
      title: "Attendance & Notes",
      description: "Review attendance, admin overrides, tutor notes and admin notes.",
    },
    {
      href: ROUTES.adminChangeRequests,
      title: "Change Requests",
      description: "Review reschedule, cancellation and availability requests and risk flags.",
    },
    {
      href: ROUTES.adminUsers,
      title: "Users & roles",
      description: "Create accounts and assign Admin, Tutor or Student roles.",
    },
  ];

  return (
    <section className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-shine-royal">Admin dashboard</h1>
        <p className="mt-1 text-sm text-shine-charcoal/70">
          Signed in as {actor.displayName}. Programme tools will appear here as milestones land.
        </p>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {cards.map((card) => (
          <Link
            key={card.href}
            href={card.href}
            className="rounded-2xl border border-shine-sky bg-white p-5 shadow-sm transition hover:border-shine-royal"
          >
            <h2 className="text-base font-semibold text-shine-charcoal">{card.title}</h2>
            <p className="mt-1 text-sm text-shine-charcoal/70">{card.description}</p>
          </Link>
        ))}
      </div>
    </section>
  );
}
