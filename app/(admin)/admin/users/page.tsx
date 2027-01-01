import type { Metadata } from "next";
import { cardClass } from "@/components/forms/styles";
import { listUsers } from "@/src/modules/identity/application/users";
import { ROLE_LABELS } from "@/src/modules/identity/domain/roles";
import { requireRoleForPage } from "@/src/shared/auth/page-guards";
import { formatBusinessDate } from "@/src/shared/time/format";
import { AddUserRoleForm } from "./add-user-role-form";
import { CreateUserForm } from "./create-user-form";

export const metadata: Metadata = {
  title: "Users",
};

export default async function AdminUsersPage() {
  const actor = await requireRoleForPage("ADMIN");
  const users = await listUsers(actor);

  return (
    <section className="space-y-4">
      <div>
        <h1 className="page-title">Users &amp; roles</h1>
        <p className="page-help">Admin-created accounts. Users can hold more than one role.</p>
      </div>

      <CreateUserForm />

      <div>
        <h2 className="list-head">All accounts ({users.length})</h2>

        {users.length === 0 ? (
          <p className={`${cardClass} page-help`}>
            No accounts yet. Create the first account above.
          </p>
        ) : (
          <ul className="row-list">
            {users.map((user) => (
              <li key={user.id}>
                <div className="session-row manage-row">
                  <div>
                    <strong>{user.displayName}</strong>
                    <span>{user.email}</span>
                    <span>
                      {user.roles.map((role) => ROLE_LABELS[role]).join(", ")} · Added{" "}
                      {formatBusinessDate(user.createdAt)}
                    </span>
                    <AddUserRoleForm userId={user.id} currentRoles={user.roles} />
                  </div>
                  <span className="mark">
                    {user.accountStatus === "ACTIVE" ? "Active" : "Deactivated"}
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
