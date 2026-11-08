
"use server";

import { revalidatePath } from "next/cache";
import { createAdminClient } from "@/lib/supabase/admin";
import { requireSuperAdmin } from "@/lib/auth/require-super-admin";

export type UserActionState = {
  ok: boolean;
  message: string;
};

const usernamePattern = /^[a-z0-9._-]{3,40}$/;

function result(
  ok: boolean,
  message: string
): UserActionState {
  return { ok, message };
}

// Record administrative operations without
// recording passwords or secret credentials.
async function writeAudit(
  actorId: string,
  action: string,
  recordId: string,
  details: Record<string, unknown> = {}
) {
  const admin = createAdminClient();

  const { error } = await admin.from("audit_logs").insert({
    actor_id: actorId,
    action,
    table_name: "profiles",
    record_id: recordId,
    details,
  });

  if (error) {
    console.error("Audit logging failed:", error.code);
  }
}

// Validate that the target account is a Member.
async function findMember(userId: string) {
  const admin = createAdminClient();

  const { data, error } = await admin
    .from("profiles")
    .select("id, username, is_active")
    .eq("id", userId)
    .eq("role", "member")
    .maybeSingle();

  if (error || !data) {
    return null;
  }

  return data;
}

// CREATE MEMBER
export async function createMember(
  _previous: UserActionState,
  formData: FormData
): Promise<UserActionState> {
  const actorId = await requireSuperAdmin();

  const username = String(
    formData.get("username") ?? ""
  ).trim().toLowerCase();

  const password = String(
    formData.get("password") ?? ""
  );

  const confirmation = String(
    formData.get("confirmPassword") ?? ""
  );

  if (!usernamePattern.test(username)) {
    return result(
      false,
      "Username must contain 3–40 English letters, numbers, dots, underscores, or hyphens."
    );
  }

  if (password.length < 12) {
    return result(
      false,
      "Password must contain at least 12 characters."
    );
  }

  if (password !== confirmation) {
    return result(false, "Passwords do not match.");
  }

  const admin = createAdminClient();

  const { data: existing, error: checkError } =
    await admin
      .from("profiles")
      .select("id")
      .ilike("username", username)
      .maybeSingle();

  if (checkError) {
    return result(false, "Unable to check username.");
  }

  if (existing) {
    return result(false, "Username already exists.");
  }

  // Supabase password Auth requires an internal
  // email identity. Staff never see or use it.
  const internalEmail =
    `staff-${crypto.randomUUID()}@restaurant-gpp.invalid`;

  const { data: created, error: authError } =
    await admin.auth.admin.createUser({
      email: internalEmail,
      password,
      email_confirm: true,
    });

  if (authError || !created.user) {
    console.error(
      "Member Auth creation failed:",
      authError?.message
    );

    return result(
      false,
      "Unable to create the Auth account. Check the Supabase server log."
    );
  }

  const newUserId = created.user.id;

  const { error: profileError } =
    await admin.from("profiles").insert({
      id: newUserId,
      username,
      login_email: internalEmail,
      role: "member",
      is_active: true,
    });

  if (profileError) {
    // Avoid leaving an orphaned Auth account.
    const { error: cleanupError } =
      await admin.auth.admin.deleteUser(newUserId);

    if (cleanupError) {
      console.error(
        "Auth cleanup failed:",
        cleanupError.message
      );
    }

    if (profileError.code === "23505") {
      return result(false, "Username already exists.");
    }

    return result(false, "Unable to save Member profile.");
  }

  await writeAudit(
    actorId,
    "member_created",
    newUserId,
    { username }
  );

  revalidatePath("/dashboard/users");

  return result(true, `Member "${username}" created successfully.`);
}

// CHANGE USERNAME
export async function changeMemberUsername(
  _previous: UserActionState,
  formData: FormData
): Promise<UserActionState> {
  const actorId = await requireSuperAdmin();

  const userId = String(formData.get("userId") ?? "");
  const username = String(
    formData.get("username") ?? ""
  ).trim().toLowerCase();

  if (!usernamePattern.test(username)) {
    return result(false, "Invalid username format.");
  }

  const member = await findMember(userId);

  if (!member) {
    return result(false, "Member not found.");
  }

  const admin = createAdminClient();

  const { error } = await admin
    .from("profiles")
    .update({ username })
    .eq("id", userId)
    .eq("role", "member");

  if (error) {
    return result(
      false,
      error.code === "23505"
        ? "Username already exists."
        : "Unable to update username."
    );
  }

  await writeAudit(
    actorId,
    "username_changed",
    userId,
    { old_username: member.username, new_username: username }
  );

  revalidatePath("/dashboard/users");

  return result(true, "Username updated successfully.");
}

// RESET MEMBER PASSWORD
export async function resetMemberPassword(
  _previous: UserActionState,
  formData: FormData
): Promise<UserActionState> {
  const actorId = await requireSuperAdmin();

  const userId = String(formData.get("userId") ?? "");
  const password = String(
    formData.get("newPassword") ?? ""
  );

  if (password.length < 12) {
    return result(
      false,
      "New password must contain at least 12 characters."
    );
  }

  const member = await findMember(userId);

  if (!member) {
    return result(false, "Member not found.");
  }

  const admin = createAdminClient();

  const { error } =
    await admin.auth.admin.updateUserById(userId, {
      password,
    });

  if (error) {
    return result(false, "Unable to update password.");
  }

  await writeAudit(
    actorId,
    "password_reset",
    userId
  );

  return result(true, "Password changed successfully.");
}

// ACTIVATE OR DEACTIVATE MEMBER
export async function setMemberStatus(
  _previous: UserActionState,
  formData: FormData
): Promise<UserActionState> {
  const actorId = await requireSuperAdmin();

  const userId = String(formData.get("userId") ?? "");
  const requestedStatus = String(
    formData.get("active") ?? ""
  );

  if (!["true", "false"].includes(requestedStatus)) {
    return result(false, "Invalid account status.");
  }

  const member = await findMember(userId);

  if (!member) {
    return result(false, "Member not found.");
  }

  const isActive = requestedStatus === "true";
  const admin = createAdminClient();

  const { error } = await admin
    .from("profiles")
    .update({ is_active: isActive })
    .eq("id", userId)
    .eq("role", "member");

  if (error) {
    return result(false, "Unable to update account status.");
  }

  await writeAudit(
    actorId,
    isActive ? "member_activated" : "member_deactivated",
    userId
  );

  revalidatePath("/dashboard/users");

  return result(
    true,
    isActive
      ? "Member activated successfully."
      : "Member deactivated successfully."
  );
}
