import { Suspense, type ReactNode } from "react";
import Link from "next/link";
import { LogOut } from "lucide-react";
import { logout } from "@/app/login/actions";
import { Brand } from "./brand";
import { WorkspaceTools } from "./workspace-tools";
import { WorkspaceFrame } from "./appearance";
import {
  CompactActions,
  TopNavigation,
  DashboardSidebarNav,
  DashboardTabs,
  QuickFind,
} from "./dashboard-nav";

function Account({ username, isAdmin }: { username: string; isAdmin: boolean }) {
  return (
    <div className="workspace-account">
      <span className="staff-badge" aria-hidden="true">
        {username.slice(0, 2).toUpperCase()}
      </span>
      <div className="workspace-account-name">
        <bdi title={username}>{username}</bdi>
        <span>{isAdmin ? "Super Admin" : "Member"}</span>
      </div>
      <form action={logout}>
        <button className="sign-out" type="submit" aria-label="Sign out" title="Sign out">
          <LogOut size={18} aria-hidden="true" />
        </button>
      </form>
    </div>
  );
}

export function DashboardShell({
  children,
  username,
  role,
  account,
}: {
  account: string;
  children: ReactNode;
  username: string;
  role: "super_admin" | "member";
}) {
  const isAdmin = role === "super_admin";
  const home = isAdmin ? "/dashboard" : "/dashboard/member";
  return (
    <WorkspaceFrame key={account} account={account} admin={isAdmin}>
      <a className="skip-link" href="#workspace-content">
        Skip to content
      </a>
      <aside className="workspace-sidebar">
        <Link href={home} aria-label="GPP Restaurant" className="brand">
          <Brand />
        </Link>

        <Suspense>
          <QuickFind isAdmin={isAdmin} />
        </Suspense>
        <div className="workspace-rail">
          <Suspense>
            <DashboardSidebarNav isAdmin={isAdmin} />
          </Suspense>
        </div>
        <WorkspaceTools desktop admin={isAdmin} />
        <Account username={username} isAdmin={isAdmin} />
      </aside>
      <div className="workspace-body">
        <header className="workspace-header">
          <Link href={home} aria-label="GPP Restaurant" className="brand">
            <Brand />
          </Link>
          <TopNavigation isAdmin={isAdmin} />
          <WorkspaceTools admin={isAdmin} />
          <CompactActions>
            <Suspense>
              <QuickFind isAdmin={isAdmin} compact />
            </Suspense>
            <Account username={username} isAdmin={isAdmin} />
          </CompactActions>
        </header>
        <main id="workspace-content" tabIndex={-1} className="workspace-main">
          {children}
        </main>
      </div>
      <Suspense>
        <DashboardTabs isAdmin={isAdmin} />
      </Suspense>
    </WorkspaceFrame>
  );
}
