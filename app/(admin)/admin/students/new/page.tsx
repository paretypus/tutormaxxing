import type { Metadata } from "next";
import Link from "next/link";
import { listLinkableStudentAccounts } from "@/src/modules/students";
import { requireRoleForPage } from "@/src/shared/auth/page-guards";
import { ROUTES } from "@/src/shared/navigation/routes";
import { CreateStudentForm } from "./create-student-form";

export const metadata: Metadata = {
  title: "Create student",
};

export default async function NewStudentPage() {
  const actor = await requireRoleForPage("ADMIN");
  const accounts = await listLinkableStudentAccounts(actor);

  return (
    <section className="space-y-6">
      <div>
        <Link
          href={ROUTES.adminStudents}
          className="text-sm font-medium text-shine-royal hover:underline"
        >
          ← Students
        </Link>
        <h1 className="page-title mt-2">Create student</h1>
        <p className="mt-1 page-help">
          Create the persistent student profile. Enrolments are added from the student page.
        </p>
      </div>

      <CreateStudentForm accounts={accounts} />
    </section>
  );
}
