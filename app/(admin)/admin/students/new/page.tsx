import type { Metadata } from "next";
import Link from "next/link";
import { requireRoleForPage } from "@/src/shared/auth/page-guards";
import { ROUTES } from "@/src/shared/navigation/routes";
import { CreateStudentForm } from "./create-student-form";

export const metadata: Metadata = {
  title: "Create student",
};

export default async function NewStudentPage() {
  await requireRoleForPage("ADMIN");

  return (
    <section className="space-y-6">
      <div>
        <Link
          href={ROUTES.adminStudents}
          className="text-sm font-medium text-shine-royal hover:underline"
        >
          ← Students
        </Link>
        <h1 className="mt-2 text-2xl font-bold tracking-tight text-shine-royal">Create student</h1>
        <p className="mt-1 text-sm text-shine-charcoal/70">
          Create the persistent student profile. Enrolments are added from the student page.
        </p>
      </div>

      <CreateStudentForm />
    </section>
  );
}
