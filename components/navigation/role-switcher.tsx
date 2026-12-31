"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { getWorkspaceRoleFromPath, type RoleWorkspace } from "@/src/modules/identity/domain/roles";

export function RoleSwitcher({ workspaces }: { workspaces: RoleWorkspace[] }) {
  const pathname = usePathname();
  const currentRole = getWorkspaceRoleFromPath(pathname);

  if (workspaces.length < 2) {
    return null;
  }

  return (
    <nav className="app-role-switch" aria-label="Switch role">
      {workspaces.map((workspace) => (
        <Link
          key={workspace.role}
          href={workspace.href}
          aria-current={workspace.role === currentRole ? "page" : undefined}
        >
          {workspace.label}
        </Link>
      ))}
    </nav>
  );
}
