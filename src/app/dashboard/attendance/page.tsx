import { Suspense } from "react";
import { connection } from "next/server";
import Link from "next/link";
import { CalendarRange } from "lucide-react";
import { requireSuperAdmin } from "@/lib/auth/require-super-admin";
import { AllMealsPanel } from "./all-meals-panel";
import type { Meal } from "./all-meals-editor";

type Props = {
  searchParams: Promise<{
    date?: string | string[];
    meal?: string | string[];
    breakfast?: string | string[];
  }>;
};

function todayBaghdad() {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: "Asia/Baghdad", year: "numeric", month: "2-digit", day: "2-digit",
  }).formatToParts(new Date());
  const value = (name: string) => parts.find((p) => p.type === name)?.value ?? "";
  return `${value("year")}-${value("month")}-${value("day")}`;
}

function isValidDay(day: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(day)) return false;
  const parsed = new Date(`${day}T12:00:00Z`);
  return !Number.isNaN(parsed.getTime()) && parsed.toISOString().slice(0, 10) === day;
}

async function AttendanceContent({ searchParams }: Props) {
  await connection();
  await requireSuperAdmin();

  const params = await searchParams;
  const today = todayBaghdad();
  const queryDate = typeof params.date === "string" ? params.date : "";
  const selectedMeal: Meal | undefined =
    params.meal === "breakfast" || params.meal === "lunch" || params.meal === "dinner"
      ? params.meal : undefined;

  // An explicitly requested future Breakfast date is tomorrow, not a new
  // base date. All other requested dates refer to the date itself.
  const tomorrowDate = new Date(`${today}T12:00:00Z`);
  tomorrowDate.setUTCDate(tomorrowDate.getUTCDate() + 1);
  const tomorrow = tomorrowDate.toISOString().slice(0, 10);
  const requestedTomorrowBreakfast = selectedMeal === "breakfast" && queryDate === tomorrow;
  const baseDate = requestedTomorrowBreakfast ? today : queryDate;
  const selectedDate = isValidDay(baseDate) && baseDate <= today ? baseDate : today;
  const initialBreakfastMode = params.breakfast === "today" || params.breakfast === "tomorrow"
    ? params.breakfast
    : selectedMeal === "breakfast" && !requestedTomorrowBreakfast
      ? "today"
      : "tomorrow";

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-950">Attendance</h1>
          <p className="mt-1 text-sm text-slate-500">Enter Lunch, Dinner, and your choice of Today or Next Day Breakfast in one save.</p>
        </div>
        <Link href="/dashboard/attendance/monthly"
          className="inline-flex items-center gap-2 rounded-xl border border-emerald-200 px-4 py-3 text-sm font-semibold text-emerald-800 hover:bg-emerald-50">
          <CalendarRange size={18} /> Monthly Attendance
        </Link>
      </div>
      <AllMealsPanel
        selectedDate={selectedDate}
        pagePath="/dashboard/attendance"
        initialTab={selectedMeal}
        initialBreakfastMode={initialBreakfastMode}
      />
    </div>
  );
}

export default function AttendancePage({ searchParams }: Props) {
  return (
    <Suspense fallback={<div className="animate-pulse rounded-2xl bg-slate-100 p-8 text-sm text-slate-500">Loading attendance entry...</div>}>
      <AttendanceContent searchParams={searchParams} />
    </Suspense>
  );
}
