import { isCalendarDate, shiftCalendarDay, todayInBaghdad } from "@/lib/calendar-date";
import { Suspense } from "react";
import { connection } from "next/server";
import Link from "next/link";
import { CalendarRange } from "lucide-react";
import { PageHeading } from "@/components/page-heading";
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

async function AttendanceContent({ searchParams }: Props) {
  await connection();
  await requireSuperAdmin();

  const params = await searchParams;
  const today = todayInBaghdad();
  const queryDate = typeof params.date === "string" ? params.date : "";
  const selectedMeal: Meal | undefined =
    params.meal === "breakfast" || params.meal === "lunch" || params.meal === "dinner"
      ? params.meal : undefined;

  // An explicitly requested future Breakfast date is tomorrow, not a new
  // base date. All other requested dates refer to the date itself.
  const tomorrow = shiftCalendarDay(today, 1);
  const requestedTomorrowBreakfast = selectedMeal === "breakfast" && queryDate === tomorrow;
  const baseDate = requestedTomorrowBreakfast ? today : queryDate;
  const selectedDate = isCalendarDate(baseDate) && baseDate <= today ? baseDate : today;
  const initialBreakfastMode = params.breakfast === "today" || params.breakfast === "tomorrow"
    ? params.breakfast
    : selectedMeal === "breakfast" && !requestedTomorrowBreakfast
      ? "today"
      : "tomorrow";

  return (
    <div className="operations-page">
      <PageHeading title="Attendance" description="Enter company meal counts for a service day." actions={
        <Link href="/dashboard/attendance/monthly" className="work-button">
          <CalendarRange size={17} aria-hidden="true" /> Monthly Attendance
        </Link>
      } />
      <AllMealsPanel
        selectedDate={selectedDate}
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
