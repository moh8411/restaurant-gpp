import { Suspense } from "react";
import { connection } from "next/server";
import { redirect } from "next/navigation";

import { PageHeading } from "@/components/page-heading";
import { todayInBaghdad } from "@/lib/calendar-date";
import { createClient } from "@/lib/supabase/server";

import { attendanceMonthView, isAttendanceMonth, loadAttendanceMonth } from "./month-data";
import MonthlyMealAttendance from "./monthly-meal-attendance";

export const instant = false;

type Props = {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

async function MonthlyPageContent({ searchParams }: Props) {
  await connection();
  const supabase = await createClient();
  const { data: { user }, error: authError } = await supabase.auth.getUser();
  if (authError || !user) redirect("/login");

  const { data: profile, error: profileError } = await supabase.from("profiles")
    .select("role,is_active").eq("id", user.id).maybeSingle();
  if (profileError || !profile?.is_active || profile.role !== "super_admin") redirect("/dashboard/member");

  const params = await searchParams;
  const today = todayInBaghdad();
  const month = typeof params.month === "string" && isAttendanceMonth(params.month) ? params.month : today.slice(0, 7);
  const [year, monthNumber] = month.split("-").map(Number);
  const monthLabel = new Intl.DateTimeFormat("en-US", { month: "long", year: "numeric", timeZone: "UTC" })
    .format(new Date(Date.UTC(year, monthNumber - 1, 1)));
  const previous = new Date(Date.UTC(year, monthNumber - 2, 1)).toISOString().slice(0, 7);
  const next = new Date(Date.UTC(year, monthNumber, 1)).toISOString().slice(0, 7);

  let view;
  try {
    view = attendanceMonthView(await loadAttendanceMonth(supabase, month), params);
  } catch (error) {
    console.error("Monthly attendance load failed:", error);
    return (
      <div className="operations-page">
        <PageHeading title="Monthly Meal Attendance" />
        <p className="work-panel p-4 text-red-800" role="alert">Unable to load attendance. Refresh the page to try again.</p>
      </div>
    );
  }

  return <MonthlyMealAttendance month={month} monthLabel={monthLabel} today={today}
    previous={isAttendanceMonth(previous) ? previous : undefined}
    next={isAttendanceMonth(next) ? next : undefined} view={view} />;
}

export default function MonthlyMealAttendancePage({ searchParams }: Props) {
  return (
    <Suspense fallback={<p className="work-panel p-4" role="status">Loading monthly attendance…</p>}>
      <MonthlyPageContent searchParams={searchParams} />
    </Suspense>
  );
}
