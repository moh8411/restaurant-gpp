
"use server";

import { revalidatePath } from "next/cache";

import { createClient } from "@/lib/supabase/server";
import { requireSuperAdmin } from "@/lib/auth/require-super-admin";

export type AttendanceActionState = {
  success: boolean;
  message: string;
};

const uuidPattern =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function result(
  success: boolean,
  message: string
): AttendanceActionState {
  return { success, message };
}

function validDate(value: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    return false;
  }

  const date = new Date(`${value}T12:00:00Z`);

  return (
    !Number.isNaN(date.getTime()) &&
    date.toISOString().slice(0, 10) === value
  );
}

function readCount(
  value: FormDataEntryValue | null
): number | null {
  if (typeof value !== "string") {
    return null;
  }

  const trimmed = value.trim();

  if (!/^(0|[1-9]\d{0,6})$/.test(trimmed)) {
    return null;
  }

  const count = Number(trimmed);

  if (
    !Number.isSafeInteger(count) ||
    count < 0 ||
    count > 1000000
  ) {
    return null;
  }

  return count;
}

export async function saveCompanyAttendance(
  _previous: AttendanceActionState,
  formData: FormData
): Promise<AttendanceActionState> {
  // 1. Verify Super Admin permissions.
  await requireSuperAdmin();

  // 2. Read the submitted fields.
  const date = String(formData.get("date") ?? "");

  const meal = String(formData.get("meal") ?? "");

  const companyId = String(
    formData.get("companyId") ?? ""
  );

  const iraqi = readCount(
    formData.get("iraqi")
  );

  const pakistani = readCount(
    formData.get("pakistani")
  );

  // 3. Validate the date.
  if (!validDate(date)) {
    return result(
      false,
      "Select a valid attendance date."
    );
  }

  // 4. Validate the meal.
  if (
    !["breakfast", "lunch", "dinner"].includes(meal)
  ) {
    return result(false, "Invalid meal.");
  }

  // 5. Validate the company.
  if (!uuidPattern.test(companyId)) {
    return result(false, "Invalid company.");
  }

  // 6. Validate both nationalities.
  if (iraqi === null || pakistani === null) {
    return result(
      false,
      "Enter whole numbers between 0 and 1,000,000."
    );
  }

  // 7. Save both counts in one transaction.
  const supabase = await createClient();

  const { error } = await supabase.rpc(
    "save_gpp_attendance",
    {
      p_date: date,
      p_meal: meal,
      p_company_id: companyId,
      p_iraqi: iraqi,
      p_pakistani: pakistani,
    }
  );

  if (error) {
    console.error("Attendance save failed:", {
      code: error.code,
      message: error.message,
    });

    if (
      error.message.includes(
        "Cannot edit an inactive company"
      )
    ) {
      return result(
        false,
        "This company is inactive. Reactivate it before editing attendance."
      );
    }

    if (
      error.message.includes(
        "Invalid attendance date"
      )
    ) {
      return result(
        false,
        "Future attendance dates are not allowed."
      );
    }

    return result(
      false,
      "Unable to save attendance. Please check the entries."
    );
  }

  // 8. Refresh the attendance page.
  revalidatePath("/dashboard/attendance");
revalidatePath("/dashboard");
  return result(
    true,
    "Attendance saved successfully."
  );
}
