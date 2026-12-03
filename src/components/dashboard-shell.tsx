import { Suspense, type ReactNode } from "react";
import Link from "next/link";
import { LogOut } from "lucide-react";

import { logout } from "@/app/login/actions";
import { Brand } from "./brand";
import { DashboardSidebarNav, DashboardTabs } from "./dashboard-nav";

export function DashboardShell({
  children,
  username,
  role,
}: {
  children: ReactNode;
  username: string;
  role: "super_admin" | "member";
}) {
  const isAdmin = role === "super_admin";
  const home = isAdmin ? "/dashboard" : "/dashboard/member";

  return (
    <div className="workspace">
      <a className="skip-link" href="#workspace-content">Skip to content</a>
      <aside className="workspace-sidebar">
        <Link href={home} className="brand"><Brand /></Link>
        <Suspense>
          <DashboardSidebarNav isAdmin={isAdmin} />
        </Suspense>
      </aside>
      <div className="workspace-body">
        <header className="workspace-header">
          <Link href={home} className="brand lg:hidden"><Brand /></Link>
          <p className="workspace-context hidden lg:block">Staff workspace</p>
          <div className="workspace-account">
            <div className="workspace-account-name hidden sm:block">
              <bdi>{username}</bdi>
              <span>{isAdmin ? "Super Admin" : "Member"}</span>
            </div>
            <form action={logout}>
              <button className="sign-out" type="submit"><LogOut size={16} aria-hidden="true" /> Sign Out</button>
            </form>
          </div>
        </header>
        <main id="workspace-content" tabIndex={-1} className="workspace-main">
          {children}
        </main>
      </div>
      <Suspense>
        <DashboardTabs isAdmin={isAdmin} />
      </Suspense>
    </div>
  );
}
