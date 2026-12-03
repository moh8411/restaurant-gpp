import Link from "next/link";
import { Suspense } from "react";
import { connection } from "next/server";
import { redirect } from "next/navigation";
import {
  Clock3,
  LockKeyhole,
  Moon,
  Sun,
  Sunrise,
  type LucideIcon,
} from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import {
  attendanceTotals, formatAttendanceCount, formatMealDate, MealAttendanceTable, type AttendanceRow,
} from "@/components/meal-attendance-table";
import { shiftDay, type Meal } from "../attendance/monthly/attendance-rules";
import { MemberDashboardRefresh } from "./member-dashboard-refresh";

const mealWindows = {
  breakfast: { label: "Breakfast", start: 19 * 60, icon: Sunrise },
  lunch: { label: "Lunch", start: 6 * 60, icon: Sun },
  dinner: { label: "Dinner", start: 11 * 60, icon: Moon },
} satisfies Record<Meal, { label: string; start: number; icon: LucideIcon }>;

const windowTime = new Intl.DateTimeFormat("en-US", { timeZone: "UTC", hour: "numeric", minute: "2-digit", hour12: true });
const windowEnd = {
  breakfast: mealWindows.lunch.start,
  lunch: mealWindows.dinner.start,
  dinner: mealWindows.breakfast.start,
};

function displayWindow(meal: Meal) {
  const start = windowTime.format(new Date(mealWindows[meal].start * 60_000));
  const end = windowTime.format(new Date(windowEnd[meal] * 60_000));
  return start + " – " + end;
}

// All dates and times are evaluated on the server in Baghdad time.
function baghdadNow(now: Date) {
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Asia/Baghdad",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).formatToParts(now);

  const part = (type: string) =>
    parts.find((item) => item.type === type)?.value ?? "";

  return {
    today: `${part("year")}-${part("month")}-${part("day")}`,
    minuteOfDay: Number(part("hour")) * 60 + Number(part("minute")),
    clock: new Intl.DateTimeFormat("en-US", {
      timeZone: "Asia/Baghdad",
      hour: "numeric",
      minute: "2-digit",
      hour12: true,
    }).format(now),
  };
}

function chooseWindow(today: string, minuteOfDay: number) {
  if (minuteOfDay >= mealWindows.breakfast.start || minuteOfDay < mealWindows.lunch.start) {
    const date = minuteOfDay >= mealWindows.breakfast.start ? shiftDay(today, 1) : today;
    return { meal: "breakfast" as const, date, title: date === today ? "This Morning’s Breakfast" : "Tomorrow’s Breakfast" };
  }
  return minuteOfDay < mealWindows.dinner.start
    ? { meal: "lunch" as const, date: today, title: "Today’s Lunch" }
    : { meal: "dinner" as const, date: today, title: "Today’s Dinner" };
}

async function MemberDashboardContent() {
  // Dynamic request-time rendering for the Baghdad clock and daily data.
  await connection();

  const supabase = await createClient();
  const { data: auth, error: authError } = await supabase.auth.getUser();
  if (authError || !auth.user) redirect("/login");

  // Enforce Member-only access on the server, not just in the menu.
  const { data: profile, error: profileError } = await supabase
    .from("profiles")
    .select("role, is_active")
    .eq("id", auth.user.id)
    .maybeSingle();

  if (profileError) {
    console.error("Member dashboard profile error:", profileError.message);
    return (
      <p className="rounded-xl border border-red-200 bg-red-50 p-5 text-red-800">
        Unable to verify your account. Refresh the page to try again.
      </p>
    );
  }
  if (!profile?.is_active) redirect("/login");
  if (profile.role !== "member") redirect("/dashboard");

  const current = baghdadNow(new Date());
  const selected = chooseWindow(current.today, current.minuteOfDay);

  // Existing read-only RPC already used by /dashboard/today-attendance.
  // It returns today's Breakfast/Lunch/Dinner and tomorrow's Breakfast.
  const { data, error } = await supabase.rpc("get_gpp_member_attendance");
  if (error || !Array.isArray(data)) {
    console.error("Member dashboard attendance error:", error?.message);
    return (
      <p role="alert" className="work-panel p-4 text-sm text-red-800">
        Unable to load attendance. Refresh the page to try again.
      </p>
    );
  }

  const rows = (data as AttendanceRow[]).filter(
    (row) => row.attendance_date === selected.date && row.meal === selected.meal
  );

  const totals = attendanceTotals(rows);
  const { icon: Icon } = mealWindows[selected.meal];

  return (
    <div className="operations-page">
      <MemberDashboardRefresh />

      <header className="page-heading">
        <div>
          <h1>Member Meal Dashboard</h1>
          <p>Review company attendance for the current meal window.</p>
          <p className="flex items-center gap-2"><Clock3 size={16} aria-hidden="true" /> {current.clock} · Baghdad</p>
        </div>
        <Link href="/dashboard/today-attendance" className="work-button">All Meals</Link>
      </header>

      <div className="grid min-w-0 items-start gap-4 xl:grid-cols-[minmax(0,1fr)_17rem]">
        <section aria-labelledby="current-meal" className="work-panel min-w-0 overflow-hidden">
          <header className="member-current-head">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 id="current-meal" className="flex items-center gap-2">
                <Icon size={22} aria-hidden="true" className="text-emerald-800" /> {selected.title}
              </h2>
              <time dateTime={selected.date} className="text-sm text-slate-600">{formatMealDate(selected.date)}</time>
            </div>
            <p>Display window {displayWindow(selected.meal)}</p>
          </header>
          <dl className="grid grid-cols-2 divide-x divide-slate-200 border-y border-slate-200 bg-slate-50">
            <div className="min-w-0 px-3 py-3">
              <dt className="text-xs text-emerald-900 sm:text-sm">Recorded Iraqi</dt>
              <dd className="mt-1 text-2xl font-bold tabular-nums text-emerald-950 [overflow-wrap:anywhere]">{formatAttendanceCount(totals.iraqi)}</dd>
            </div>
            <div className="min-w-0 px-3 py-3">
              <dt className="text-xs text-emerald-900 sm:text-sm">Recorded Pakistani</dt>
              <dd className="mt-1 text-2xl font-bold tabular-nums text-emerald-950 [overflow-wrap:anywhere]">{formatAttendanceCount(totals.pakistani)}</dd>
            </div>
          </dl>
          <h3 id="company-attendance" className="border-b border-slate-200 px-4 py-3 font-bold">Company Attendance</h3>
          <MealAttendanceTable titleId="company-attendance" rows={rows} />
        </section>

        <section aria-labelledby="meal-schedule" className="work-panel overflow-hidden">
          <header className="meal-section-head">
            <h2 id="meal-schedule" className="font-bold">Attendance Display Schedule</h2>
            <p className="text-xs text-slate-600">Baghdad time</p>
          </header>
          <ul className="grid divide-y divide-slate-200 sm:grid-cols-3 sm:divide-x sm:divide-y-0 xl:grid-cols-1 xl:divide-x-0 xl:divide-y">
            {(["breakfast", "lunch", "dinner"] as const).map((meal) => {
              const { label, icon: RuleIcon } = mealWindows[meal];
              const isCurrent = selected.meal === meal;
              return (
                <li key={meal} aria-current={isCurrent ? "true" : undefined}
                  className={`flex min-w-0 items-start gap-3 px-4 py-3 text-sm ${isCurrent ? "bg-emerald-50 text-emerald-950" : "text-slate-700"}`}>
                  <RuleIcon size={18} className="mt-0.5 shrink-0" aria-hidden="true" />
                  <div>
                    <p className="font-semibold">{label}</p>
                    <p className="mt-0.5 text-xs">{displayWindow(meal)}</p>
                    {isCurrent && <p className="mt-1 text-xs font-semibold text-emerald-800">Showing now</p>}
                  </div>
                </li>
              );
            })}
          </ul>
        </section>
      </div>

      <p className="flex items-start gap-2 text-xs text-slate-600">
        <LockKeyhole size={15} className="mt-0.5 shrink-0" aria-hidden="true" />
        Saved counts refresh every minute.
      </p>
    </div>
  );
}

function Loading() {
  return (
    <div className="space-y-4" role="status" aria-label="Loading member attendance">
      <div className="h-12 w-full max-w-72 motion-safe:animate-pulse rounded-xl bg-slate-200" />
      <div className="h-36 motion-safe:animate-pulse rounded-2xl bg-slate-100" />
      <div className="h-60 motion-safe:animate-pulse rounded-2xl bg-slate-100" />
    </div>
  );
}

export default function MemberDashboardPage() {
  return (
    <Suspense fallback={<Loading />}>
      <MemberDashboardContent />
    </Suspense>
  );
}
