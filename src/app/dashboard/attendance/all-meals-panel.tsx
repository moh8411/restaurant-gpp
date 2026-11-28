import { connection } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { requireSuperAdmin } from "@/lib/auth/require-super-admin";
import { AllMealsEditor, type CompanyAttendanceRow, type Meal } from "./all-meals-editor";

type Props = {
  selectedDate: string;
  pagePath: string;
  month?: string;
  initialTab?: Meal;
  initialBreakfastMode?: "today" | "tomorrow";
};

type AttendanceRow = {
  company_id: string;
  attendance_date: string;
  meal: Meal;
  nationality: "iraqi" | "pakistani";
  person_count: number;
};

function shift(day: string, days: number) {
  const [year, month, date] = day.split("-").map(Number);
  return new Date(Date.UTC(year, month - 1, date + days)).toISOString().slice(0, 10);
}

function todayBaghdad() {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: "Asia/Baghdad", year: "numeric", month: "2-digit", day: "2-digit",
  }).formatToParts(new Date());
  const part = (name: string) => parts.find((p) => p.type === name)?.value ?? "";
  return `${part("year")}-${part("month")}-${part("day")}`;
}

function isValidDay(day: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(day)) return false;
  const value = new Date(`${day}T12:00:00Z`);
  return !Number.isNaN(value.getTime()) && value.toISOString().slice(0, 10) === day;
}

export async function AllMealsPanel({ selectedDate, pagePath, month, initialTab, initialBreakfastMode }: Props) {
  await connection();
  await requireSuperAdmin();

  const today = todayBaghdad();
  if (!isValidDay(selectedDate) || selectedDate > today) {
    return <div className="rounded-xl border border-red-200 bg-red-50 p-5 text-sm text-red-800">Select today or an earlier date.</div>;
  }

  const tomorrow = shift(selectedDate, 1);
  const yesterday = shift(selectedDate, -1);
  const supabase = await createClient();
  const companiesResult = await supabase.from("companies")
    .select("id,name").eq("is_active", true).order("name");

  if (companiesResult.error) {
    console.error("All meals companies loading failed:", companiesResult.error.message);
    return <div className="rounded-xl border border-red-200 bg-red-50 p-5 text-sm text-red-800">Unable to load companies. Check Supabase permissions.</div>;
  }

  // Read previous day + selected day + tomorrow's Breakfast.
  // Pagination avoids Supabase's default 1,000-row response cap.
  const attendance: AttendanceRow[] = [];
  let offset = 0;
  for (;;) {
    const { data, error } = await supabase.from("meal_attendance")
      .select("company_id,attendance_date,meal,nationality,person_count")
      .gte("attendance_date", yesterday)
      .lte("attendance_date", tomorrow)
      .order("id", { ascending: true })
      .range(offset, offset + 999);
    if (error) {
      console.error("All meals attendance loading failed:", error.message);
      return <div className="rounded-xl border border-red-200 bg-red-50 p-5 text-sm text-red-800">Unable to load attendance records.</div>;
    }
    attendance.push(...((data ?? []) as AttendanceRow[]));
    if ((data ?? []).length < 1000) break;
    offset += 1000;
    if (offset > 30000) {
      return <div className="rounded-xl border border-red-200 bg-red-50 p-5 text-sm text-red-800">Attendance result too large for this entry page.</div>;
    }
  }

  const counts = new Map<string, { iraqi: number | null; pakistani: number | null }>();
  for (const row of attendance) {
    const key = `${row.company_id}|${row.attendance_date}|${row.meal}`;
    const item = counts.get(key) ?? { iraqi: null, pakistani: null };
    if (row.nationality === "iraqi") item.iraqi = Number(row.person_count);
    if (row.nationality === "pakistani") item.pakistani = Number(row.person_count);
    counts.set(key, item);
  }

  function makeRows(day: string, breakfastMode: "today" | "tomorrow"): CompanyAttendanceRow[] {
    const entries: CompanyAttendanceRow[] = [];
    for (const company of companiesResult.data ?? []) {
      for (const meal of ["breakfast", "lunch", "dinner"] as const) {
        const actualDate = meal === "breakfast" && breakfastMode === "tomorrow" ? shift(day, 1) : day;
        const value = counts.get(`${company.id}|${actualDate}|${meal}`);
        entries.push({
          companyId: company.id,
          companyName: company.name,
          meal,
          iraqi: value?.iraqi ?? null,
          pakistani: value?.pakistani ?? null,
        });
      }
    }
    return entries;
  }

  const rows = makeRows(selectedDate, "tomorrow");
  const todayBreakfastRows = makeRows(selectedDate, "today").filter((row) => row.meal === "breakfast");
  const previousRows = makeRows(yesterday, "tomorrow");
  const previousTodayRows = makeRows(yesterday, "today");

  return <AllMealsEditor
    key={`${selectedDate}:${initialTab ?? "breakfast"}:${initialBreakfastMode ?? "tomorrow"}`}
    date={selectedDate}
    today={today}
    tomorrow={tomorrow}
    rows={rows}
    todayBreakfastRows={todayBreakfastRows}
    previousRows={previousRows}
    previousTodayRows={previousTodayRows}
    pagePath={pagePath}
    month={month}
    initialTab={initialTab}
    initialBreakfastMode={initialBreakfastMode}
  />;
}
