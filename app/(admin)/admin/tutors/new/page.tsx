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
        <h1 className="page-title mt-2">Create tutor</h1>
        <p className="mt-1 page-help">
          Create a new tutor account or link an existing Tutor account that does not yet have a
          tutor profile. Add the Tutor role on Users first if the account does not have it.
        </p>
      </div>

      <CreateTutorForm accounts={accounts} />
    </section>
  );
}
