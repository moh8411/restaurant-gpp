
import { Suspense, type ReactNode } from "react";
import { redirect } from "next/navigation";
import { connection } from "next/server";

import { createClient } from "@/lib/supabase/server";
import { DashboardShell } from "@/components/dashboard-shell";

type DashboardLayoutProps = {
  children: ReactNode;
};

// Protected dashboard rendered at request time
async function ProtectedDashboard({
  children,
}: DashboardLayoutProps) {
  // Important for Next.js 16 Cache Components.
  // Wait for an actual incoming request before
  // accessing Supabase authentication.
  await connection();

  const supabase = await createClient();

  // Verify the signed-in user.
  const { data, error } =
    await supabase.auth.getClaims();

  if (error || !data?.claims?.sub) {
    redirect("/login");
  }

  // Check that the Restaurant GPP account is active.
  const { data: profile, error: profileError } =
    await supabase
      .from("profiles")
      .select("username, role, is_active")
      .eq("id", data.claims.sub)
      .maybeSingle();

  if (
    profileError ||
    !profile ||
    !profile.is_active
  ) {
    redirect("/login");
  }


  return (
    <DashboardShell
      account={data.claims.sub}
      username={profile.username}
      role={
        profile.role === "super_admin"
          ? "super_admin"
          : "member"
      }
    >
      {children}
    </DashboardShell>
  );

}

// Loading interface during authentication
function DashboardLoading() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-slate-50">
      <div className="text-center" role="status">
        <div aria-hidden="true" className="mx-auto h-10 w-10 motion-safe:animate-spin rounded-full border-4 border-emerald-100 border-t-emerald-700" />

        <p className="mt-4 text-sm font-medium text-slate-500">
          Opening staff workspace…
        </p>
      </div>
    </div>
  );
}

// Main layout with Suspense boundary
export default function DashboardLayout({
  children,
}: DashboardLayoutProps) {
  return (
    <Suspense fallback={<DashboardLoading />}>
      <ProtectedDashboard>
        {children}
      </ProtectedDashboard>
    </Suspense>
  );
}
