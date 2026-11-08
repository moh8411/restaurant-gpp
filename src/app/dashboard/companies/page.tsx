
import { Suspense } from "react";
import { connection } from "next/server";

import { createClient } from "@/lib/supabase/server";
import { requireSuperAdmin } from "@/lib/auth/require-super-admin";

import CompanyManager, {
  type Company,
} from "./company-manager";

// Load company data for the signed-in administrator.
async function CompaniesContent() {
  // Prevent request-specific data being prerendered.
  await connection();

  // Only Super Admin can access this page.
  await requireSuperAdmin();

  const supabase = await createClient();

  const { data, error } = await supabase
    .from("companies")
    .select("id, name, is_active, created_at")
    .order("name", { ascending: true });

  if (error) {
    console.error(
      "Load companies:",
      error.message
    );

    return (
      <div className="rounded-2xl border border-red-200 bg-red-50 p-5 text-sm text-red-700">
        Unable to load companies.
        Please check the database connection.
      </div>
    );
  }

  return (
    <CompanyManager
      companies={(data ?? []) as Company[]}
    />
  );
}

// Loading placeholder
function CompaniesLoading() {
  return (
    <div className="space-y-5">
      <div className="h-9 w-64 animate-pulse rounded-xl bg-slate-200" />

      <div className="grid grid-cols-3 gap-3">
        {[1, 2, 3].map((item) => (
          <div
            key={item}
            className="h-28 animate-pulse rounded-2xl bg-slate-100"
          />
        ))}
      </div>

      <div className="h-64 animate-pulse rounded-2xl bg-slate-100" />
    </div>
  );
}

// Main page
export default function CompaniesPage() {
  return (
    <Suspense fallback={<CompaniesLoading />}>
      <CompaniesContent />
    </Suspense>
  );
}
