import type { Metadata } from "next";
import Link from "next/link";
import { listAdminChangeRequests } from "@/src/modules/change-requests";
import { requireRoleForPage } from "@/src/shared/auth/page-guards";
import { ROUTES } from "@/src/shared/navigation/routes";

export const metadata: Metadata = {
  title: "Admin dashboard",
};

export default async function AdminDashboardPage() {
  const actor = await requireRoleForPage("ADMIN");
  const requests = await listAdminChangeRequests(actor);
  const pendingCount = requests.filter((request) => request.status === "PENDING").length;

  const links = [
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
    <section className="space-y-4">
      <div>
        <h1 className="page-title">Admin dashboard</h1>
        <p className="page-help">Signed in as {actor.displayName}.</p>
      </div>

      {pendingCount > 0 ? (
        <div className="feature">
          <div className="flex flex-wrap gap-2">
            <span className="chip">Needs attention</span>
            <span className="chip chip-yellow">
              {pendingCount} {pendingCount === 1 ? "request" : "requests"}
            </span>
          </div>
          <div className="feature-inner">
            <h2 className="page-title">
              {pendingCount === 1
                ? "1 request is waiting for approval"
                : `${pendingCount} requests are waiting for approval`}
            </h2>
            <p className="page-help">
              Review schedule and availability changes before they take effect.
            </p>
            <div style={{ marginTop: 14 }}>
              <Link href={ROUTES.adminChangeRequests} className="btn">
                Review requests
              </Link>
            </div>
          </div>
        </div>
      ) : (
        <div className="card">
          <h2 className="page-title">Nothing waiting for approval</h2>
          <p className="page-help">Open a programme tool below when you need to make a change.</p>
        </div>
      )}

      <div className="card">
        <ul className="m-0 list-none p-0">
          {links.map((item) => (
            <li
              key={item.href}
              className="flex flex-wrap items-center justify-between gap-3 border-b border-[rgba(7,84,165,0.12)] py-3.5 last:border-b-0"
            >
              <div>
                <p className="m-0 font-bold">{item.title}</p>
                <p className="page-help">{item.description}</p>
              </div>
              <Link href={item.href} className="btn btn-soft">
                Open
              </Link>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
