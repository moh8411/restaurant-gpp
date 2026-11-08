
"use server";

import { revalidatePath } from "next/cache";

import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { requireSuperAdmin } from "@/lib/auth/require-super-admin";

export type CompanyActionState = {
  success: boolean;
  message: string;
};

function response(
  success: boolean,
  message: string
): CompanyActionState {
  return { success, message };
}

// Remove unnecessary spaces and validate company names.
function validateCompanyName(value: FormDataEntryValue | null) {
  if (typeof value !== "string") {
    return null;
  }

  const name = value.trim().replace(/\s+/g, " ");

  if (
    name.length < 2 ||
    name.length > 100 ||
    /[\u0000-\u001F\u007F]/.test(name)
  ) {
    return null;
  }

  return name;
}

// Validate submitted company IDs.
function validUUID(value: string) {
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(
    value
  );
}

// Save an administrator activity in the audit log.
async function recordAudit(
  actorId: string,
  action: string,
  companyId: string,
  details: Record<string, unknown>
) {
  const admin = createAdminClient();

  const { error } = await admin
    .from("audit_logs")
    .insert({
      actor_id: actorId,
      action,
      table_name: "companies",
      record_id: companyId,
      details,
    });

  if (error) {
    console.error(
      "Company audit log failed:",
      error.message
    );
  }
}

// =====================================
// CREATE COMPANY
// =====================================
export async function createCompany(
  _previous: CompanyActionState,
  formData: FormData
): Promise<CompanyActionState> {
  const actorId = await requireSuperAdmin();

  const name = validateCompanyName(
    formData.get("name")
  );

  if (!name) {
    return response(
      false,
      "Company name must contain 2 to 100 valid characters."
    );
  }

  const supabase = await createClient();

  const { data, error } = await supabase
    .from("companies")
    .insert({
      name,
      is_active: true,
    })
    .select("id")
    .single();

  if (error) {
    if (error.code === "23505") {
      return response(
        false,
        "A company with this name already exists."
      );
    }

    console.error("Create company:", error.message);

    return response(
      false,
      "Unable to create company."
    );
  }

  await recordAudit(
    actorId,
    "company_created",
    data.id,
    { name }
  );

  revalidatePath("/dashboard/companies");

  return response(
    true,
    `Company "${name}" created successfully.`
  );
}

// =====================================
// CHANGE COMPANY NAME
// =====================================
export async function updateCompany(
  _previous: CompanyActionState,
  formData: FormData
): Promise<CompanyActionState> {
  const actorId = await requireSuperAdmin();

  const companyId = String(
    formData.get("companyId") ?? ""
  );

  const name = validateCompanyName(
    formData.get("name")
  );

  if (!validUUID(companyId)) {
    return response(false, "Invalid company ID.");
  }

  if (!name) {
    return response(
      false,
      "Company name must contain 2 to 100 valid characters."
    );
  }

  const supabase = await createClient();

  const { data: existing, error: lookupError } =
    await supabase
      .from("companies")
      .select("name")
      .eq("id", companyId)
      .maybeSingle();

  if (lookupError || !existing) {
    return response(false, "Company not found.");
  }

  if (existing.name === name) {
    return response(true, "Company name is unchanged.");
  }

  const { data, error } = await supabase
    .from("companies")
    .update({ name })
    .eq("id", companyId)
    .select("id")
    .maybeSingle();

  if (error) {
    if (error.code === "23505") {
      return response(
        false,
        "A company with this name already exists."
      );
    }

    console.error("Update company:", error.message);

    return response(
      false,
      "Unable to update company."
    );
  }

  if (!data) {
    return response(false, "Company not found.");
  }

  await recordAudit(
    actorId,
    "company_renamed",
    companyId,
    {
      old_name: existing.name,
      new_name: name,
    }
  );

  revalidatePath("/dashboard/companies");

  return response(
    true,
    "Company name updated successfully."
  );
}

// =====================================
// ACTIVATE / DEACTIVATE COMPANY
// =====================================
export async function setCompanyStatus(
  _previous: CompanyActionState,
  formData: FormData
): Promise<CompanyActionState> {
  const actorId = await requireSuperAdmin();

  const companyId = String(
    formData.get("companyId") ?? ""
  );

  const requestedStatus = String(
    formData.get("isActive") ?? ""
  );

  if (!validUUID(companyId)) {
    return response(false, "Invalid company ID.");
  }

  if (!["true", "false"].includes(requestedStatus)) {
    return response(false, "Invalid status.");
  }

  const isActive = requestedStatus === "true";

  const supabase = await createClient();

  const { data, error } = await supabase
    .from("companies")
    .update({
      is_active: isActive,
    })
    .eq("id", companyId)
    .select("id, name")
    .maybeSingle();

  if (error || !data) {
    return response(
      false,
      "Unable to update company status."
    );
  }

  await recordAudit(
    actorId,
    isActive
      ? "company_activated"
      : "company_deactivated",
    companyId,
    {
      company_name: data.name,
      is_active: isActive,
    }
  );

  revalidatePath("/dashboard/companies");
revalidatePath("/dashboard");
  return response(
    true,
    isActive
      ? "Company activated successfully."
      : "Company deactivated successfully."
  );
}
