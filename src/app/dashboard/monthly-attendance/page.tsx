import { Suspense } from "react";
import { connection } from "next/server";
import { redirect } from "next/navigation";

import { PageHeading } from "@/components/page-heading";
import { todayInBaghdad, shiftCalendarDay } from "@/lib/calendar-date";
import { createClient } from "@/lib/supabase/server";

import { attendanceMonthView, isAttendanceMonth, loadAttendanceMonth } from "./month-data";
import { loadMonthControl } from "./load-control";
import MonthlyMealAttendance from "./monthly-meal-attendance";

export const instant = false;

type Props = {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

async function MonthlyPageContent({ searchParams }: Props) {
  await connection();
  const supabase = await createClient();
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();
  if (authError || !user) redirect("/login");

  const { data: profile, error: profileError } = await supabase
    .from("profiles")
    .select("role,is_active")
    .eq("id", user.id)
    .maybeSingle();
  if (profileError || !profile?.is_active || profile.role !== "super_admin") redirect("/dashboard/member");

  const params = await searchParams;
  const today = todayInBaghdad();
  const month =
    typeof params.month === "string" && isAttendanceMonth(params.month) ? params.month : today.slice(0, 7);
  const [year, monthNumber] = month.split("-").map(Number);
  const monthLabel = new Intl.DateTimeFormat("en-US", {
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  }).format(new Date(Date.UTC(year, monthNumber - 1, 1)));
  const previous = new Date(Date.UTC(year, monthNumber - 2, 1)).toISOString().slice(0, 7);
  const next = new Date(Date.UTC(year, monthNumber, 1)).toISOString().slice(0, 7);

  let view, previousRows, control;
  try {
    const [data, state] = await Promise.all([
      loadAttendanceMonth(supabase, month),
      loadMonthControl(supabase, month).catch(() => null),
    ]);
    control = state;
    view = attendanceMonthView(data, params);
    previousRows = attendanceMonthView(
      { ...data, dates: data.dates.map((day) => shiftCalendarDay(day, -1)) },
      { company: params.company, meal: params.meal },
    ).rows;
  } catch (error) {
    console.error("Monthly attendance load failed:", error);
    return (
      <div className="operations-page">
        <PageHeading title="Monthly Meal Attendance" />
        <p className="work-panel p-4 text-red-800" role="alert">
          Unable to load attendance. Refresh the page to try again.
        </p>
      </div>
    );
  }

  return (
    <MonthlyMealAttendance
      key={user.id + month}
      account={user.id}
      control={control}
      previousRows={previousRows}
      month={month}
      monthLabel={monthLabel}
      today={today}
      previous={isAttendanceMonth(previous) ? previous : undefined}
      next={isAttendanceMonth(next) ? next : undefined}
      view={view}
    />
  );
}

export default function MonthlyMealAttendancePage({ searchParams }: Props) {
  return (
    <Suspense
      fallback={
        <p className="work-panel p-4" role="status">
          Loading monthly attendance…
        </p>
      }
    >
      <MonthlyPageContent searchParams={searchParams} />
    </Suspense>
  );
}
