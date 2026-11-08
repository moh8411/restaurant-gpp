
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
  const username = String(
    formData.get("username") ?? ""
  )
    .trim()
    .toLowerCase();

  const password = String(
    formData.get("password") ?? ""
  );

  const invalidCredentials = {
    error: "Invalid username or password.",

  };

  // Validate username format.
  if (
    !/^[a-z0-9._-]{3,40}$/.test(username) ||
    password.length === 0
  ) {
    return invalidCredentials;
  }

  // Resolve the username on the server only.
  const admin = createAdminClient();

  const { data: account, error: lookupError } =
    await admin
      .from("profiles")
      .select("login_email, is_active")
      .eq("username", username)
      .maybeSingle();

  if (lookupError) {
    return {
      error: "Unable to access the login database.",
    };
  }

  if (
    !account ||
    !account.login_email ||
    !account.is_active
  ) {
    return invalidCredentials;
  }

  // Authenticate using Supabase Auth.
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
        status: authError?.status ?? null,
      });
    }

    return invalidCredentials;
  }


  // Confirm a valid active Restaurant GPP profile.
  const { data: profile, error: profileError } =
    await supabase
      .from("profiles")
      .select("id, username, role, is_active")
      .eq("id", data.user.id)
      .maybeSingle();

  if (
    profileError ||
    !profile ||
    !profile.is_active ||
    profile.username.toLowerCase() !== username
  ) {
    await supabase.auth.signOut();

    return {
      error: "Your account is not authorized.",
    };
  }
  console.log("LOGIN DEBUG:", {
    usernameReceived: formData.has("username"),
    passwordReceived: formData.has("password"),
    usernameLength: String(
      formData.get("username") ?? ""
    ).trim().length,
    passwordLength: String(
      formData.get("password") ?? ""
    ).length,
  });

redirect(
  profile.role === "super_admin"
    ? "/dashboard"
    : "/dashboard/purchases"
);

}
/////////
export async function logout() {
  const supabase = await createClient();

  await supabase.auth.signOut();

  redirect("/login");
}
