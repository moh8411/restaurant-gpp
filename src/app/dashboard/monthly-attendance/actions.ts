"use server";

import { revalidatePath } from "next/cache";
import { isCalendarDate } from "@/lib/calendar-date";
import { createClient } from "@/lib/supabase/server";
import { meals } from "./attendance-rules";

export type SaveMealRowState = {
  success: boolean;
  message: string;
};

const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

async function requireSuperAdmin() {
  const supabase = await createClient();

  const {
    data: { user },
    error: userError,
  } = await supabase.auth.getUser();

  if (userError || !user) {
    return { supabase: null, error: "Please sign in again." };
  }

  const { data: profile, error: profileError } =
    await supabase
      .from("profiles")
      .select("role, is_active")
      .eq("id", user.id)
      .maybeSingle();

  if (
    profileError ||
    !profile ||
    !profile.is_active ||
    profile.role !== "super_admin"
  ) {
    return {
      supabase: null,
      error: "Super Admin access required.",
    };
  }

  return { supabase, error: null };
}

export async function saveMonthlyMealRow(
  _previous: SaveMealRowState,
  formData: FormData
): Promise<SaveMealRowState> {
  const auth = await requireSuperAdmin();

  if (!auth.supabase) {
    return {
      success: false,
      message: auth.error ?? "Not authorized.",
    };
  }

  const supabase = auth.supabase;

  const attendanceDate = String(
    formData.get("attendance_date") ?? ""
  ).trim();

  const meal = String(
    formData.get("meal") ?? ""
  ).trim().toLowerCase();

  if (
    !isCalendarDate(attendanceDate) ||
    !meals.some((mealName) => mealName === meal)
  ) {
    return {
      success: false,
      message: "Invalid date or meal.",
    };
  }

  const payload: {
    attendance_date: string;
    meal: string;
    company_id: string;
    category_id: string;
    head_count: number;
  }[] = [];

  for (const [key, rawValue] of formData.entries()) {
    if (!key.startsWith("count:")) continue;

    const parts = key.split(":");
    if (parts.length !== 3) continue;

    const companyId = parts[1];
    const categoryId = parts[2];

    if (
      !UUID_PATTERN.test(companyId) ||
      !UUID_PATTERN.test(categoryId)
    ) {
      return {
        success: false,
        message: "Invalid company or group identifier.",
      };
    }

    const stringValue = String(rawValue ?? "").trim();
    if (!stringValue) continue;

    if (!/^\d+$/.test(stringValue)) {
      return {
        success: false,
        message: "Attendance counts must be whole numbers.",
      };
    }

    const headCount = Number(stringValue);

    if (
      !Number.isSafeInteger(headCount) ||
      headCount < 0 ||
      headCount > 1000000
    ) {
      return {
        success: false,
        message: "Attendance count is out of allowed range.",
      };
    }

    payload.push({
      attendance_date: attendanceDate,
      meal,
      company_id: companyId,
      category_id: categoryId,
      head_count: headCount,
    });
  }

  if (payload.length === 0) {
    return {
      success: false,
      message: "No attendance values were submitted.",
    };
  }

  const { error } = await supabase
    .from("gpp_attendance_group_counts")
    .upsert(payload, {
      onConflict:
        "attendance_date,meal,company_id,category_id",
    });

  if (error) {
    console.error("saveMonthlyMealRow:", error.message);

    return {
      success: false,
      message: error.message,
    };
  }

  revalidatePath("/dashboard");
  revalidatePath("/dashboard/monthly-attendance");
  revalidatePath("/dashboard/member");

  return {
    success: true,
    message: "Meal row saved successfully.",
  };
}
