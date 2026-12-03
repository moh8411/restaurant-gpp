import { Suspense } from "react";
import { connection } from "next/server";
import { redirect } from "next/navigation";
import { PageHeading } from "@/components/page-heading";
import { Moon, Sun, Sunrise } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import {
  attendanceTotals, formatAttendanceCount, formatMealDate, MealAttendanceTable, type AttendanceRow,
} from "@/components/meal-attendance-table";
import { shiftDay, todayInBaghdad } from "../attendance/monthly/attendance-rules";

const meals = [
  { id: "breakfast", meal: "breakfast", title: "Breakfast", icon: Sunrise, accent: "text-amber-800" },
  { id: "lunch", meal: "lunch", title: "Lunch", icon: Sun, accent: "text-sky-800" },
  { id: "dinner", meal: "dinner", title: "Dinner", icon: Moon, accent: "text-slate-700" },
  { id: "next-breakfast", meal: "breakfast", title: "Tomorrow’s Breakfast", icon: Sunrise, accent: "text-emerald-800" },
] as const;

async function TodayAttendanceContent() {
  await connection();
  const supabase = await createClient();
  const { data: auth, error: authError } = await supabase.auth.getUser();
  if (authError || !auth.user) redirect("/login");

  // The RPC restricts the read to active members and Super Admins.
  const { data, error } = await supabase.rpc("get_gpp_member_attendance");
  if (error || !Array.isArray(data)) {
    console.error("Today Attendance RPC error:", error?.message);
    return <p role="alert" className="work-panel p-4 text-sm text-red-800">
      Unable to load attendance. Refresh the page to try again.
    </p>;
  }

  const today = todayInBaghdad();
  const tomorrow = shiftDay(today, 1);
  const rows = data as AttendanceRow[];
  const mealSections = meals.map((meal) => {
    const date = meal.id === "next-breakfast" ? tomorrow : today;
    const mealRows = rows.filter((row) => row.attendance_date === date && row.meal === meal.meal);
    return { ...meal, date, rows: mealRows, totals: attendanceTotals(mealRows) };
  });

  return (
    <div className="operations-page">
      <PageHeading title="Meal Attendance for Today" description={
        <><time dateTime={today}>{formatMealDate(today)}</time> in Baghdad</>
      } />

      <section aria-labelledby="meal-summary" className="work-panel overflow-hidden">
        <div className="meal-section-head">
          <h2 id="meal-summary" className="font-bold">Recorded Attendance by Meal</h2>
          <span className="text-xs text-slate-600">View only</span>
        </div>
        <nav aria-label="Jump to meal" className="meal-index">
          {mealSections.map(({ id, title, icon: Icon, accent, totals }) => (
            <a key={id} href={"#" + id} className="focus-visible:-outline-offset-2">
              <span>
                <Icon size={17} aria-hidden="true" className={`mt-0.5 shrink-0 ${accent}`} />
                <span>{title}</span>
              </span>
              <dl>
                <div className="min-w-0">
                  <dt className="text-xs text-slate-600 [overflow-wrap:anywhere]">Iraqi</dt>
                  <dd className="font-bold tabular-nums [overflow-wrap:anywhere]">{formatAttendanceCount(totals.iraqi)}</dd>
                </div>
                <div className="min-w-0">
                  <dt className="text-xs text-slate-600 [overflow-wrap:anywhere]">Pakistani</dt>
                  <dd className="font-bold tabular-nums [overflow-wrap:anywhere]">{formatAttendanceCount(totals.pakistani)}</dd>
                </div>
              </dl>
            </a>
          ))}
        </nav>
        <p id="attendance-count-note" className="border-t border-slate-200 px-3 py-2 text-xs text-slate-600 sm:px-5">
          A dash indicates a missing count.
        </p>
      </section>

      <div className="grid min-w-0 gap-5">
        {mealSections.map(({ id, title, date, icon: Icon, accent, rows, totals }) => {
          const titleId = id + "-title";
          return (
            <section key={id} id={id} aria-labelledby={titleId} className="work-panel min-w-0 scroll-mt-5 overflow-hidden target:outline-2 target:outline-offset-2 target:outline-emerald-700">
              <header className="meal-section-head">
                <div className="flex min-w-0 items-center gap-2">
                  <Icon size={20} aria-hidden="true" className={`shrink-0 ${accent}`} />
                  <h2 id={titleId} className="text-lg font-bold">{title}</h2>
                </div>
                <time dateTime={date} className="ml-auto text-right text-sm text-slate-600">{formatMealDate(date)}</time>
              </header>
              <MealAttendanceTable titleId={titleId} descriptionId="attendance-count-note" rows={rows} totals={totals} />
            </section>
          );
        })}
      </div>
    </div>
  );
}

export default function TodayAttendancePage() {
  return (
    <Suspense fallback={<p role="status" className="work-panel p-4 text-sm text-slate-600">Loading today’s attendance…</p>}>
      <TodayAttendanceContent />
    </Suspense>
  );
}
