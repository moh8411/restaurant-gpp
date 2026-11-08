
import { Suspense } from "react";
import { connection } from "next/server";

import { createAdminClient } from "@/lib/supabase/admin";
import { requireSuperAdmin } from "@/lib/auth/require-super-admin";
import UserManager, { type StaffUser } from "./user-manager";

async function UsersContent() {
  // Render private user data at request time.
  await connection();

  // Only a Super Admin can continue.
  await requireSuperAdmin();

  const admin = createAdminClient();

  const { data, error } = await admin
    .from("profiles")
    .select("id, username, role, is_active, created_at")
    .order("created_at", { ascending: true });

  if (error) {
    return (
      <div className="rounded-2xl border border-red-200 bg-red-50 p-5 text-red-700">
        Unable to load staff accounts.
      </div>
    );
  }

  return <UserManager users={(data ?? []) as StaffUser[]} />;
}

function LoadingUsers() {
  return (
    <div className="space-y-4">
      <div className="h-10 w-64 animate-pulse rounded-xl bg-slate-200" />
      <div className="h-36 animate-pulse rounded-2xl bg-slate-100" />
      <div className="h-64 animate-pulse rounded-2xl bg-slate-100" />
    </div>
  );
}

export default function UsersPage() {
  return (
    <Suspense fallback={<LoadingUsers />}>
      <UsersContent />
    </Suspense>
  );
}
