"use server";

import { revalidateAttendance } from "../revalidate-attendance";
import { isCalendarDate } from "@/lib/calendar-date";
import { createClient } from "@/lib/supabase/server";
import { isAttendanceMonth, loadAttendanceMonth } from "./month-data";
import { meals } from "./attendance-rules";

export type SaveMealRowState = {
  success: boolean;
  message: string;
};

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

async function requireSuperAdmin() {
  const supabase = await createClient();

  const {
    data: { user },
    error: userError,
  } = await supabase.auth.getUser();

  if (userError || !user) {
    return { supabase: null, error: "Please sign in again." };
  }

  const { data: profile, error: profileError } = await supabase
    .from("profiles")
    .select("role, is_active")
    .eq("id", user.id)
    .maybeSingle();

  if (profileError || !profile || !profile.is_active || profile.role !== "super_admin") {
    return {
      supabase: null,
      error: "Super Admin access required.",
    };
  }

  return { supabase, error: null };
}

export async function saveMonthlyMealRow(
  _previous: SaveMealRowState,
  formData: FormData,
): Promise<SaveMealRowState> {
  const auth = await requireSuperAdmin();

  if (!auth.supabase) {
    return {
      success: false,
      message: auth.error ?? "Not authorized.",
    };
  }

  const supabase = auth.supabase;

  const attendanceDate = String(formData.get("attendance_date") ?? "").trim();

  const meal = String(formData.get("meal") ?? "")
    .trim()
    .toLowerCase();

  if (!isCalendarDate(attendanceDate) || !meals.some((mealName) => mealName === meal)) {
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

    if (!UUID_PATTERN.test(companyId) || !UUID_PATTERN.test(categoryId)) {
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

    if (!Number.isSafeInteger(headCount) || headCount < 0 || headCount > 1000000) {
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

  const { error } = await supabase.from("gpp_attendance_group_counts").upsert(payload, {
    onConflict: "attendance_date,meal,company_id,category_id",
  });

  if (error) {
    console.error("saveMonthlyMealRow:", error.message);

    return {
      success: false,
      message: error.message,
    };
  }

  revalidateAttendance();

  return {
    success: true,
    message: "Meal row saved successfully.",
  };
}

export async function changeMonth(_previous: SaveMealRowState, data: FormData): Promise<SaveMealRowState> {
  const auth = await requireSuperAdmin();
  if (!auth.supabase) return { success: false, message: "Super Admin access required." };
  const month = String(data.get("month") ?? "");
  const reason = String(data.get("reason") ?? "").trim();
  const locked = data.get("locked");
  if (
    !isCalendarDate(month + "-01") ||
    !reason ||
    reason.length > 300 ||
    (locked !== "true" && locked !== "false")
  )
    return { success: false, message: "Check the month and enter a reason." };
  const { error } = await auth.supabase.rpc("gpp_change_month", {
    p_month: month + "-01",
    p_locked: locked === "true",
    p_reason: reason,
  });
  if (error)
    return {
      success: false,
      message: "Could not change the month. Refresh and verify the current status and database setup.",
    };
  revalidateAttendance();
  return { success: true, message: locked === "true" ? "Month closed." : "Month reopened." };
}

export type BatchEdit = {
  date: string;
  meal: string;
  company: string;
  group: string;
  value: string;
  original: string;
};

// Save the reviewed range with one upsert. A conflict or invalid field rejects the batch.
export async function saveMonthlyRange(changes: BatchEdit[]): Promise<SaveMealRowState> {
  const auth = await requireSuperAdmin();
  if (!auth.supabase) return { success: false, message: "Super Admin access required." };
  const invalid = { success: false, message: "Verify the range and counts. Nothing was saved." };
  if (!Array.isArray(changes) || !changes.length || changes.length > 5000) return invalid;
  const month = changes[0]?.date?.slice?.(0, 7);
  if (typeof month !== "string" || !isAttendanceMonth(month)) return invalid;
  const unique = new Set<string>();
  const payload = [];
  for (const edit of changes) {
    if (
      !edit ||
      typeof edit.date !== "string" ||
      !isCalendarDate(edit.date) ||
      !edit.date.startsWith(month + "-") ||
      !meals.some((m) => m === edit.meal) ||
      !UUID_PATTERN.test(edit.company) ||
      !UUID_PATTERN.test(edit.group) ||
      typeof edit.value !== "string" ||
      !/^\d{1,7}$/.test(edit.value) ||
      Number(edit.value) > 1000000
    )
      return invalid;
    const key = [edit.date, edit.meal, edit.company, edit.group].join("/");
    if (unique.has(key)) return invalid;
    unique.add(key);
    payload.push({
      attendance_date: edit.date,
      meal: edit.meal,
      company_id: edit.company,
      category_id: edit.group,
      head_count: Number(edit.value),
    });
  }
  const source = await loadAttendanceMonth(auth.supabase, month);
  const enabled = new Set(source.companies.flatMap((c) => c.groups.map((g) => c.id + "/" + g.id)));
  for (const edit of changes) {
    const count = source.countFor(edit.date, edit.meal, edit.company, edit.group);
    if (!enabled.has(edit.company + "/" + edit.group) || String(count ?? "") !== edit.original)
      return {
        success: false,
        message: "The register changed. Refresh and review the drafts before saving.",
      };
  }
  const { error } = await auth.supabase.from("gpp_attendance_group_counts").upsert(payload, {
    onConflict: "attendance_date,meal,company_id,category_id",
  });
  if (error)
    return {
      success: false,
      message: /^Month \d{4}-\d{2} is closed/.test(error.message)
        ? error.message
        : "Could not save the range. Review your entries and try again.",
    };
  revalidateAttendance();
  return { success: true, message: "Saved " + payload.length + " counts." };
}
