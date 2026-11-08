
import { Suspense, type ReactNode } from "react";
import { connection } from "next/server";
import { redirect } from "next/navigation";

import { createClient } from "@/lib/supabase/server";

type ModuleLayoutProps = {
  children: ReactNode;
  params: Promise<{
    module: string;
  }>;
};

async function CheckModuleAccess({
  children,
  params,
}: ModuleLayoutProps) {
  await connection();

  const { module } = await params;
  const supabase = await createClient();

  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    redirect("/login");
  }

  const { data: profile } = await supabase
    .from("profiles")
    .select("role, is_active")
    .eq("id", user.id)
    .maybeSingle();

  if (!profile?.is_active) {
    redirect("/login");
  }

  const memberModules = [
    "purchases",
    "inventory",
  ];

  if (
    profile.role !== "super_admin" &&
    !memberModules.includes(module)
  ) {
    redirect("/dashboard/purchases");
  }

  return <>{children}</>;
}

export default function ModuleLayout(
  props: ModuleLayoutProps
) {
  return (
    <Suspense
      fallback={
        <div className="p-6 text-sm text-slate-500">
          Checking access...
        </div>
      }
    >
      <CheckModuleAccess {...props} />
    </Suspense>
  );
}
