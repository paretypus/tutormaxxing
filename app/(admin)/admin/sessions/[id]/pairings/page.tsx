import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { getPairingWorkspace } from "@/src/modules/pairings";
import { requireRoleForPage } from "@/src/shared/auth/page-guards";
import { isAppError } from "@/src/shared/errors/app-error";
import { ROUTES } from "@/src/shared/navigation/routes";
import { PairingWorkspace } from "../../../pairings/pairing-workspace";

export const metadata: Metadata = {
  title: "Pairing workspace",
};

export default async function SessionPairingPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const actor = await requireRoleForPage("ADMIN");

  let workspace;
  try {
    workspace = await getPairingWorkspace(actor, id);
  } catch (error) {
    if (isAppError(error) && error.status === 404) {
      notFound();
    }
    throw error;
  }

  return (
    <section className="space-y-4">
      <div className="flex flex-wrap items-center gap-4 text-sm font-medium">
        <Link href={ROUTES.adminPairings} className="text-shine-royal hover:underline">
          ← Pairings
        </Link>
        <Link
          href={`/admin/sessions/${workspace.session.id}`}
          className="text-shine-royal hover:underline"
        >
          ← Session details
        </Link>
      </div>

      <PairingWorkspace
        session={{
          id: workspace.session.id,
          date: workspace.session.date,
          startTime: workspace.session.startTime,
          endTime: workspace.session.endTime,
          capacity: workspace.session.capacity,
          status: workspace.session.status,
          academicYearName: workspace.session.academicYearName,
        }}
        isConfirmed={workspace.isConfirmed}
        initialAssignments={workspace.assignments}
        tutors={workspace.tutors}
        students={workspace.students}
        history={workspace.history}
      />
    </section>
  );
}
