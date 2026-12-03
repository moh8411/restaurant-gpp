"use server";

import { revalidatePath } from "next/cache";
import { requireSuperAdmin } from "@/lib/auth/require-super-admin";
import { createClient } from "@/lib/supabase/server";
import { canEditMeal, meals, parseCountChanges, todayInBaghdad, type Meal } from "./attendance-rules";

export async function saveMonthlyRow(date: string, meal: Meal, payload: unknown) {
  await requireSuperAdmin();
  const today = todayInBaghdad();
  const changes = parseCountChanges(payload);
  if (!meals.includes(meal) || !canEditMeal(date, meal, today) || !changes) {
    return { saved: [], message: "Enter valid counts from 0 to 1,000,000 for an editable meal." };
  }
  const nextBreakfast = date > today;

  const supabase = await createClient();
  const saved: string[] = [];
  for (const row of changes) {
    let { iraqi, pakistani } = row;
    if (iraqi === undefined || pakistani === undefined) {
      const { data, error } = await supabase.from("meal_attendance").select("nationality,person_count")
        .eq("attendance_date", date).eq("meal", meal).eq("company_id", row.company);
      if (error) {
        console.error("Monthly attendance lookup failed:", error.code);
        break;
      }
      iraqi ??= data.find((count) => count.nationality === "iraqi")?.person_count ?? 0;
      pakistani ??= data.find((count) => count.nationality === "pakistani")?.person_count ?? 0;
    }
    const result = nextBreakfast
      ? await supabase.rpc("save_gpp_next_breakfast", {
          p_company_id: row.company, p_expected_date: date, p_iraqi: iraqi, p_pakistani: pakistani,
        })
      : await supabase.rpc("save_gpp_attendance", {
          p_date: date, p_meal: meal, p_company_id: row.company, p_iraqi: iraqi, p_pakistani: pakistani,
        });
    if (result.error) {
      console.error("Monthly attendance save failed:", result.error.message);
      break;
    }
    saved.push(row.company);
  }

  if (saved.length) revalidatePath("/dashboard", "layout");
  return {
    saved,
    message: saved.length === changes.length ? "Saved." :
      saved.length ? "Some counts were saved. Retry the remaining changes." : "Could not save attendance. Please retry.",
  };
}
