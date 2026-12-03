
import { Suspense } from "react";
import { redirect } from "next/navigation";
import { connection } from "next/server";

import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";

async function HomeRedirect() {
  await connection();

  const supabase = await createClient();

  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    redirect("/login");
  }

  const admin = createAdminClient();

  const { data: profile, error: profileError } =
    await admin
      .from("profiles")
      .select("role, is_active")
      .eq("id", user.id)
      .maybeSingle();

  if (profileError) {
    console.error(
      "Home profile lookup failed:",
      profileError.message
    );

    return (
      <p className="p-6 text-sm text-red-700">
        Unable to load your account profile.
        Please try again.
      </p>
    );
  }

  if (!profile?.is_active) {
    await supabase.auth.signOut();
    redirect("/login");
  }

  if (profile.role === "member") {
    redirect("/dashboard/member");
  }

  if (profile.role === "super_admin") {
    redirect("/dashboard");
  }

  await supabase.auth.signOut();
  redirect("/login");
}

export default function HomePage() {
  return (
    <Suspense
      fallback={
        <p role="status" className="p-6 text-sm text-slate-600">
          Opening staff workspace…
        </p>
      }
    >
      <HomeRedirect />
    </Suspense>
  );
}
