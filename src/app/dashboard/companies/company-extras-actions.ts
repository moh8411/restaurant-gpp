
"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";

export type ExtraActionState = {
  success: boolean;
  message: string;
};

const uuidPattern =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

async function adminClient() {
  const supabase = await createClient();

  const { data: auth, error } =
    await supabase.auth.getUser();

  if (error || !auth.user) return null;

  const { data: profile, error: profileError } =
    await supabase
      .from("profiles")
      .select("role,is_active")
      .eq("id", auth.user.id)
      .maybeSingle();

  if (
    profileError ||
    profile?.role !== "super_admin" ||
    !profile.is_active
  ) {
    return null;
  }

  return supabase;
}

function refresh() {
  revalidatePath("/dashboard");
  revalidatePath("/dashboard/companies");
  revalidatePath("/dashboard/monthly-attendance");
  revalidatePath("/dashboard/member");
}

export async function addCompanyGroup(
  _previous: ExtraActionState,
  formData: FormData
): Promise<ExtraActionState> {
  const companyId = String(
    formData.get("company_id") ?? ""
  );

  const name = String(
    formData.get("group_name") ?? ""
  ).trim();

  if (
    !uuidPattern.test(companyId) ||
    !/^[\p{L}\p{N}][\p{L}\p{N} /&()_-]{1,39}$/u.test(name)
  ) {
    return {
      success: false,
      message: "Enter a group name of 2–40 characters.",
    };
  }

  const supabase = await adminClient();

  if (!supabase) {
    return {
      success: false,
      message: "Super Admin access required.",
    };
  }

  const { error } = await supabase.rpc(
    "gpp_add_company_attendance_category",
    {
      p_company_id: companyId,
      p_category_name: name,
    }
  );

  if (error) {
    return {
      success: false,
      message: error.message,
    };
  }

  refresh();

  return {
    success: true,
    message: `${name} added or restored.`,
  };
}

export async function changeCompanyGroup(
  _previous: ExtraActionState,
  formData: FormData
): Promise<ExtraActionState> {
  const companyId = String(
    formData.get("company_id") ?? ""
  );

  const groupId = String(
    formData.get("group_id") ?? ""
  );

  const nextState = String(
    formData.get("enabled") ?? ""
  );

  if (
    !uuidPattern.test(companyId) ||
    !uuidPattern.test(groupId) ||
    !["true", "false"].includes(nextState)
  ) {
    return {
      success: false,
      message: "Invalid group information.",
    };
  }

  const supabase = await adminClient();

  if (!supabase) {
    return {
      success: false,
      message: "Super Admin access required.",
    };
  }

  const enabled = nextState === "true";

  const { error } = await supabase.rpc(
    "gpp_set_company_attendance_category",
    {
      p_company_id: companyId,
      p_category_id: groupId,
      p_enabled: enabled,
    }
  );

  if (error) {
    return {
      success: false,
      message: error.message,
    };
  }

  refresh();

  return {
    success: true,
    message: enabled
      ? "Group restored."
      : "Group removed from future entry. History kept.",
  };
}

export async function deleteUnusedCompany(
  _previous: ExtraActionState,
  formData: FormData
): Promise<ExtraActionState> {
  const companyId = String(
    formData.get("company_id") ?? ""
  );

  const confirmName = String(
    formData.get("confirm_name") ?? ""
  ).trim();

  if (!uuidPattern.test(companyId) || !confirmName) {
    return {
      success: false,
      message: "Confirm the company name.",
    };
  }

  const supabase = await adminClient();

  if (!supabase) {
    return {
      success: false,
      message: "Super Admin access required.",
    };
  }

  const { error } = await supabase.rpc(
    "gpp_delete_unused_company",
    {
      p_company_id: companyId,
      p_confirmation: confirmName,
    }
  );

  if (error) {
    return {
      success: false,
      message: error.message,
    };
  }

  refresh();

  return {
    success: true,
    message: "Company deleted.",
  };
}
