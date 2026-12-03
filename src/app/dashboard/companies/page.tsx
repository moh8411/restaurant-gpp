
import { Suspense } from "react";
import { connection } from "next/server";
import { redirect } from "next/navigation";

import { createClient } from "@/lib/supabase/server";

import CompanyManager, {
  type Company,
  type CategoryOption,
  type Group,
} from "./company-manager";

// Loading UI while Supabase data is being fetched
function CompaniesLoading() {
  return (
    <div className="mx-auto max-w-7xl space-y-5 pb-10">
      <div className="h-36 animate-pulse rounded-2xl bg-slate-200" />

      <div className="grid grid-cols-3 gap-3">
        {[1, 2, 3].map((item) => (
          <div
            key={item}
            className="h-24 animate-pulse rounded-xl bg-slate-100"
          />
        ))}
      </div>

      <div className="h-16 animate-pulse rounded-xl bg-slate-100" />

      {[1, 2, 3].map((item) => (
        <div
          key={item}
          className="h-28 animate-pulse rounded-2xl bg-slate-100"
        />
      ))}
    </div>
  );
}

// Dynamic content is placed inside Suspense
async function CompaniesContent() {
  await connection();

  const supabase = await createClient();

  // Authentication
  const { data: auth, error: authError } =
    await supabase.auth.getUser();

  if (authError || !auth.user) {
    redirect("/login");
  }

  // Super Admin permission
  const { data: profile, error: profileError } =
    await supabase
      .from("profiles")
      .select("role, is_active")
      .eq("id", auth.user.id)
      .maybeSingle();

  if (profileError) {
    console.error(
      "Companies profile error:",
      profileError.message
    );

    return (
      <div className="rounded-2xl border border-red-200 bg-red-50 p-5 text-red-800">
        Unable to verify your account permissions.
      </div>
    );
  }

  if (!profile?.is_active) {
    redirect("/login");
  }

  if (profile.role !== "super_admin") {
    redirect("/dashboard/member");
  }

  // Load companies and their attendance groups
  const [
    companyResult,
    categoryResult,
    assignmentResult,
  ] = await Promise.all([
    supabase
      .from("companies")
      .select("id, name, is_active, created_at")
      .order("name"),

    supabase
      .from("gpp_attendance_categories")
      .select("id, name")
      .order("name"),

    supabase
      .from("gpp_company_attendance_categories")
      .select("company_id, category_id, is_enabled"),
  ]);

  // Error handling
  if (
    companyResult.error ||
    categoryResult.error ||
    assignmentResult.error
  ) {
    console.error("Companies data errors:", {
      companies: companyResult.error?.message,
      categories: categoryResult.error?.message,
      assignments: assignmentResult.error?.message,
    });

    return (
      <div className="rounded-2xl border border-red-200 bg-red-50 p-5 text-red-800">
        <h2 className="font-bold">
          Unable to load Companies
        </h2>

        <p className="mt-2 text-sm">
          Check that your attendance category SQL
          migration has been installed successfully
          in Supabase.
        </p>
      </div>
    );
  }

  // Available attendance categories
  const categoryOptions: CategoryOption[] =
    categoryResult.data ?? [];

  const categoryNames = new Map(
    categoryOptions.map((category) => [
      category.id,
      category.name,
    ])
  );

  const assignments = assignmentResult.data ?? [];

  // Connect each company to its own attendance groups
  const companies: Company[] = (
    companyResult.data ?? []
  ).map((company) => ({
    id: company.id,
    name: company.name,
    is_active: company.is_active,
    created_at: company.created_at,

    groups: assignments
      .filter(
        (entry) =>
          entry.company_id === company.id
      )
      .flatMap((entry): Group[] => {
        const name = categoryNames.get(
          entry.category_id
        );

        if (!name) {
          return [];
        }

        return [
          {
            id: entry.category_id,
            name,
            enabled: entry.is_enabled,
          },
        ];
      })
      .sort((a, b) =>
        a.name.localeCompare(b.name)
      ),
  }));

  // Render the existing company manager
  return (
    <CompanyManager
      companies={companies}
      categoryOptions={categoryOptions}
    />
  );
}

// Main page: Suspense wraps all dynamic data access
export default function CompaniesPage() {
  return (
    <Suspense fallback={<CompaniesLoading />}>
      <CompaniesContent />
    </Suspense>
  );
}
