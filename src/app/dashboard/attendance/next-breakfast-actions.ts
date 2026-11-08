"use server";

import { revalidatePath } from "next/cache";
import { requireSuperAdmin } from "@/lib/auth/require-super-admin";
import { createClient } from "@/lib/supabase/server";

export type NextBreakfastState = {
  success: boolean;
  message: string;
};

const uuidPattern =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function count(value: FormDataEntryValue | null): number | null {
  const raw = String(value ?? "").trim();
  if (!/^\d+$/.test(raw)) return null;
  const parsed = Number(raw);
  return Number.isSafeInteger(parsed) && parsed >= 0 && parsed <= 1000000
    ? parsed
    : null;
}

export async function saveNextBreakfast(
  _previous: NextBreakfastState,
  formData: FormData
): Promise<NextBreakfastState> {
  await requireSuperAdmin();

  const companyId = String(formData.get("company_id") ?? "");
  const expectedDate = String(formData.get("expected_date") ?? "");
  const iraqi = count(formData.get("iraqi"));
  const pakistani = count(formData.get("pakistani"));

  if (
    !uuidPattern.test(companyId) ||
    !/^\d{4}-\d{2}-\d{2}$/.test(expectedDate) ||
    iraqi === null ||
    pakistani === null
  ) {
    return { success: false, message: "Enter valid Iraqi and Pakistani counts." };
  }

  const supabase = await createClient();
  const { error } = await supabase.rpc("save_gpp_next_breakfast", {
    p_company_id: companyId,
    p_expected_date: expectedDate,
    p_iraqi: iraqi,
    p_pakistani: pakistani,
  });

  if (error) {
    console.error("Next breakfast save failed:", error.message);
    return {
      success: false,
      message: error.message.includes("date has changed")
        ? "The date changed at midnight. Refresh the page and retry."
        : "Could not save attendance. Verify the SQL migration and your access.",
    };
  }

  for (const path of [
    "/dashboard/attendance",
    "/dashboard/attendance/monthly",
    "/dashboard/today-attendance",
    "/dashboard/operations",
    "/dashboard/reports",
    "/dashboard",
  ]) {
    revalidatePath(path);
  }

  return { success: true, message: "Tomorrow's Breakfast saved successfully." };
}
