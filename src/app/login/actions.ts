
"use server";

import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";

type LoginState = {
  error: string | null;
};

export async function login(
  _previousState: LoginState,
  formData: FormData
): Promise<LoginState> {
  const username = String(formData.get("username") ?? "")
    .trim()
    .toLowerCase();

  const password = String(formData.get("password") ?? "");

  const invalidCredentials: LoginState = {
    error: "Invalid username or password.",
  };

  if (
    !/^[a-z0-9._-]{3,40}$/.test(username) ||
    password.length === 0
  ) {
    return invalidCredentials;
  }

  const admin = createAdminClient();

  const { data: account, error: lookupError } = await admin
    .from("profiles")
    .select("id, login_email, role, is_active")
    .eq("username", username)
    .maybeSingle();

  if (lookupError) {
    console.error(
      "Login profile lookup failed:",
      lookupError.message
    );

    return {
      error: "Unable to access the login database.",
    };
  }

  if (
    !account?.id ||
    !account.login_email ||
    !account.is_active
  ) {
    return invalidCredentials;
  }

  const supabase = await createClient();

  const { data, error: authError } =
    await supabase.auth.signInWithPassword({
      email: account.login_email,
      password,
    });

  if (authError || !data.user) {
    if (process.env.NODE_ENV === "development") {
      console.error("SUPABASE LOGIN ERROR:", {
        code: authError?.code ?? "unknown",
        message: authError?.message ?? "No user returned",
      });
    }

    return invalidCredentials;
  }

  if (
    data.user.id !== account.id ||
    (account.role !== "super_admin" &&
      account.role !== "member")
  ) {
    await supabase.auth.signOut();
    return invalidCredentials;
  }

  redirect(
    account.role === "super_admin"
      ? "/dashboard"
      : "/dashboard/member"
  );
}

export async function logout() {
  const supabase = await createClient();

  await supabase.auth.signOut();

  redirect("/login");
}
