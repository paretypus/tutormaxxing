import type { Metadata } from "next";
import { listUsers } from "@/src/modules/identity/application/users";
import { ROLE_LABELS } from "@/src/modules/identity/domain/roles";
import { requireRoleForPage } from "@/src/shared/auth/page-guards";
import { formatBusinessDate } from "@/src/shared/time/format";
import { CreateUserForm } from "./create-user-form";

export const metadata: Metadata = {
  title: "Users",
};

export default async function AdminUsersPage() {
  const actor = await requireRoleForPage("ADMIN");
  const users = await listUsers(actor);

  return (
    <section className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-shine-royal">Users &amp; roles</h1>
        <p className="mt-1 text-sm text-shine-charcoal/70">
          Admin-created accounts. Users can hold more than one role.
        </p>
      </div>

      <CreateUserForm />

      <div className="rounded-2xl border border-shine-sky bg-white p-5 shadow-sm">
        <h2 className="text-lg font-semibold text-shine-charcoal">
          All accounts{" "}
          <span className="text-sm font-normal text-shine-charcoal/60">({users.length})</span>
        </h2>

        {users.length === 0 ? (
          <p className="mt-3 text-sm text-shine-charcoal/70">
            No accounts yet. Create the first account above.
          </p>
        ) : (
          <ul className="mt-4 divide-y divide-shine-sky">
            {users.map((user) => (
              <li
                key={user.id}
                className="flex flex-col gap-2 py-3 sm:flex-row sm:items-center sm:justify-between"
              >
                <div>
                  <p className="text-sm font-medium text-shine-charcoal">{user.displayName}</p>
                  <p className="text-sm text-shine-charcoal/70">{user.email}</p>
                </div>
                <div className="flex flex-wrap items-center gap-2 text-xs">
                  {user.roles.map((role) => (
                    <span
                      key={role}
                      className="rounded-full bg-shine-sky px-2.5 py-1 font-medium text-shine-royal"
                    >
                      {ROLE_LABELS[role]}
                    </span>
                  ))}
                  <span
                    className={
                      user.accountStatus === "ACTIVE"
                        ? "rounded-full bg-emerald-100 px-2.5 py-1 font-medium text-emerald-800"
                        : "rounded-full bg-shine-charcoal/10 px-2.5 py-1 font-medium text-shine-charcoal/70"
                    }
                  >
                    {user.accountStatus === "ACTIVE" ? "Active" : "Deactivated"}
                  </span>
                  <span className="text-shine-charcoal/60">
                    Added {formatBusinessDate(user.createdAt)}
                  </span>
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>
    </section>
  );
}
