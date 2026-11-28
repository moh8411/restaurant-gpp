"use server";

import { revalidatePath } from "next/cache";
import { requireSuperAdmin } from "@/lib/auth/require-super-admin";
import { createClient } from "@/lib/supabase/server";

export type AllMealsSaveState = {
  success: boolean;
  message: string;
};

type Meal = "breakfast" | "lunch" | "dinner";
type SaveRow = {
  company_id: string;
  attendance_date: string;
  meal: Meal;
  iraqi: number;
  pakistani: number;
};

const uuidPattern =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function validDay(day: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(day)) return false;
  const parsed = new Date(`${day}T12:00:00Z`);
  return !Number.isNaN(parsed.getTime()) &&
    parsed.toISOString().slice(0, 10) === day;
}

function validCount(value: unknown): value is number {
  return typeof value === "number" &&
    Number.isSafeInteger(value) && value >= 0 && value <= 1000000;
}

export async function saveAllMealAttendance(
  _previous: AllMealsSaveState,
  formData: FormData
): Promise<AllMealsSaveState> {
  await requireSuperAdmin();

  const baseDate = String(formData.get("base_date") ?? "");
  const raw = String(formData.get("entries") ?? "");

  if (!validDay(baseDate) || raw.length > 200000) {
    return { success: false, message: "Invalid attendance date or form size." };
  }

  let entries: unknown;
  try {
    entries = JSON.parse(raw);
  } catch {
    return { success: false, message: "Invalid attendance form data." };
  }

  if (!Array.isArray(entries) || entries.length === 0 || entries.length > 1500) {
    return { success: false, message: "No valid company attendance entries found." };
  }

  const seen = new Set<string>();
  const cleaned: SaveRow[] = [];
  for (const entry of entries) {
    if (!entry || typeof entry !== "object") {
      return { success: false, message: "Invalid attendance row." };
    }
    const row = entry as Record<string, unknown>;
    const company = row.company_id;
    const meal = row.meal;
    const attendanceDate = row.attendance_date;
    if (
      typeof company !== "string" || !uuidPattern.test(company) ||
      (meal !== "breakfast" && meal !== "lunch" && meal !== "dinner") ||
      typeof attendanceDate !== "string" || !validDay(attendanceDate) ||
      !validCount(row.iraqi) || !validCount(row.pakistani)
    ) {
      return { success: false, message: "Enter whole numbers from 0 to 1,000,000 for every company and meal." };
    }
    const expectedBreakfastToday = baseDate;
    const nextDay = new Date(`${baseDate}T12:00:00Z`);
    nextDay.setUTCDate(nextDay.getUTCDate() + 1);
    const expectedBreakfastTomorrow = nextDay.toISOString().slice(0, 10);
    if (meal === "breakfast") {
      if (attendanceDate !== expectedBreakfastToday && attendanceDate !== expectedBreakfastTomorrow) {
        return { success: false, message: "Breakfast must be on the selected date or the next date." };
      }
    } else if (attendanceDate !== baseDate) {
      return { success: false, message: "Lunch and Dinner must use the selected date." };
    }
    const key = `${company}:${meal}`;
    if (seen.has(key)) {
      return { success: false, message: "Duplicate company and meal entry." };
    }
    seen.add(key);
    cleaned.push({
      company_id: company,
      attendance_date: attendanceDate,
      meal,
      iraqi: row.iraqi,
      pakistani: row.pakistani,
    });
  }

  const breakfastDates = new Set(cleaned.filter((row) => row.meal === "breakfast").map((row) => row.attendance_date));
  if (breakfastDates.size !== 1) {
    return { success: false, message: "Choose one Breakfast date for all companies." };
  }

  const supabase = await createClient();
  // One RPC = one PostgreSQL transaction. All rows save, or none save.
  const { error } = await supabase.rpc("save_gpp_all_meals", {
    p_base_date: baseDate,
    p_entries: cleaned,
  });

  if (error) {
    console.error("Bulk attendance save failed:", error.code, error.message);
    const message = error.message.toLowerCase();
    if (message.includes("date") || message.includes("future")) {
      return { success: false, message: "The date is no longer valid. Reload the page and try again." };
    }
    if (message.includes("not authorized") || error.code === "42501") {
      return { success: false, message: "Only an active Super Admin can save attendance." };
    }
    return {
      success: false,
      message: "Could not save. Verify the save_gpp_all_meals SQL function in Supabase. No partial batch was saved.",
    };
  }

  [
    "/dashboard/attendance",
    "/dashboard/attendance/monthly",
    "/dashboard/today-attendance",
    "/dashboard/member",
    "/dashboard/reports",
    "/dashboard/operations",
    "/dashboard",
  ].forEach((path) => revalidatePath(path));

  return {
    success: true,
    message: "All company attendance saved successfully, including the selected Breakfast date.",
  };
}
