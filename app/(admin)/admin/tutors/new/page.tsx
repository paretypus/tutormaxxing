import type { Metadata } from "next";
import Link from "next/link";
import { listLinkableAccounts } from "@/src/modules/tutors";
import { requireRoleForPage } from "@/src/shared/auth/page-guards";
import { ROUTES } from "@/src/shared/navigation/routes";
import { CreateTutorForm } from "./create-tutor-form";

export const metadata: Metadata = {
  title: "Create tutor",
};

export default async function NewTutorPage() {
  const actor = await requireRoleForPage("ADMIN");
  const accounts = await listLinkableAccounts(actor);

  return (
    <section className="space-y-6">
      <div>
        <Link
          href={ROUTES.adminTutors}
          className="text-sm font-medium text-shine-royal hover:underline"
        >
          ← Tutors
        </Link>
        <h1 className="mt-2 text-2xl font-bold tracking-tight text-shine-royal">Create tutor</h1>
        <p className="mt-1 text-sm text-shine-charcoal/70">
          Create a new tutor account or link an existing account (for example an Admin who also
          tutors).
        </p>
      </div>

      <CreateTutorForm accounts={accounts} />
    </section>
  );
}
