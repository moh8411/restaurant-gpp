import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { ArrowLeft, ArrowRight, Download } from "lucide-react";
import { requireSuperAdmin } from "@/lib/auth/require-super-admin";
import { RowInputs } from "./row-inputs";
import { canEditMeal, meals, todayInBaghdad, type Meal } from "./attendance-rules";
import { isAttendanceMonth, loadAttendanceMonth } from "./month-data";

const title = "Monthly Meal Attendance";
const monthlyPath = "/dashboard/attendance/monthly";
const monthFormat = new Intl.DateTimeFormat("en-US", { month: "long", year: "numeric", timeZone: "UTC" });
const dayFormat = new Intl.DateTimeFormat("en-GB", { weekday: "long", month: "long", day: "numeric", timeZone: "UTC" });

export const metadata: Metadata = { title };

type Props = { searchParams: Promise<{ month?: string | string[] }> };

function monthShift(month: string, offset: number) {
  const [year, number] = month.split("-").map(Number);
  return new Date(Date.UTC(year, number - 1 + offset, 1)).toISOString().slice(0, 7);
}

function attendanceUrl(date: string, meal: Meal, today: string) {
  const nextBreakfast = meal === "breakfast" && date > today;
  const params = new URLSearchParams({ date: nextBreakfast ? today : date, meal });
  if (meal === "breakfast") params.set("breakfast", nextBreakfast ? "tomorrow" : "today");
  return `/dashboard/attendance?${params}#all-meals-entry`;
}

async function MatrixContent({ searchParams }: Props) {
  await connection();
  await requireSuperAdmin();
  const today = todayInBaghdad();
  const query = await searchParams;
  const month = query.month ?? today.slice(0, 7);
  if (typeof month !== "string" || !isAttendanceMonth(month)) {
    return <p className="work-panel p-4">Choose a valid month. <Link className="underline" href={monthlyPath}>Return to current month</Link></p>;
  }

  let attendance;
  try {
    attendance = await loadAttendanceMonth(month);
  } catch (error) {
    console.error("Monthly attendance load failed:", error);
    return <p role="alert" className="work-panel p-4 text-red-800">Unable to load monthly attendance. Please try again.</p>;
  }

  const { companies, dates, countsFor } = attendance;
  const monthLabel = monthFormat.format(new Date(month + "-01T12:00:00Z"));
  const previous = monthShift(month, -1);
  const next = monthShift(month, 1);
  const columnCount = companies.length * 2 + 2;
  const todayInMatrix = companies.length > 0 && today.startsWith(month + "-");

  return (
    <div className="operations-page">
      <header className="page-heading">
        <div>
          <h1 id="monthly-attendance-title">{title}</h1>
          <p><time dateTime={month}>{monthLabel}</time></p>
        </div>
        <a href={`${monthlyPath}/export?month=${month}`} className="work-button work-primary">
          <Download size={16} aria-hidden="true" /> Export Excel
        </a>
      </header>

      <section aria-labelledby="monthly-attendance-title" className="work-panel min-w-0">
        <div className="month-toolbar">
          <form method="get" action={monthlyPath} className="flex min-w-0 flex-wrap items-center gap-2">
            <div className="flex min-w-0 items-center gap-1">
              {isAttendanceMonth(previous) && (
                <Link href={`?month=${previous}`} prefetch={false} aria-label="Previous month" className="work-button">
                  <ArrowLeft size={17} aria-hidden="true" />
                </Link>
              )}
              <input key={month} name="month" type="month" defaultValue={month} min="2000-01" max="2100-12"
                aria-label="Month" required className="min-h-11 min-w-0 max-w-full rounded-lg border border-slate-200 px-2" />
              {isAttendanceMonth(next) && (
                <Link href={`?month=${next}`} prefetch={false} aria-label="Next month" className="work-button">
                  <ArrowRight size={17} aria-hidden="true" />
                </Link>
              )}
            </div>
            <button type="submit" className="work-button">View Month</button>
          </form>
          <div className="page-actions">
            {todayInMatrix && <a href={`#attendance-day-${today}`} className="work-button">Go to Today</a>}
            <Link href="/dashboard/attendance" className="work-button">Daily Entry</Link>
          </div>
        </div>

      {companies.length === 0 ? (
        <p className="p-5 text-sm text-slate-600">
          No active companies. <Link href="/dashboard/companies" className="font-semibold text-emerald-800 underline">Manage Companies</Link>
        </p>
      ) : (
        <>
          <p id="matrix-help" className="border-b border-slate-200 px-3 py-2 text-sm text-slate-600 sm:px-5">
            Save changes by meal row. Excel includes saved counts.
            <span className="block sm:hidden">Swipe across to see every company and the save action.</span>
          </p>
          <div tabIndex={0} role="region" aria-label="Monthly attendance grid" className="attendance-matrix-scroll">
            <table aria-describedby="matrix-help" className="attendance-matrix text-sm">
              <caption className="sr-only">Meal attendance by company for {monthLabel}</caption>
              <colgroup><col /></colgroup>
              {companies.map(({ id }) => <colgroup key={id} span={2} />)}
              <colgroup><col /></colgroup>
              <thead>
                <tr className="bg-emerald-900 text-white">
                  <th rowSpan={2} scope="col" className="attendance-matrix-meal bg-emerald-900 px-3 py-2 text-start">Meal</th>
                  {companies.map(({ id, name }) => (
                    <th key={id} colSpan={2} scope="colgroup" className="max-w-72 border-s border-emerald-700 px-2 py-2 text-center">
                      <bdi className="[overflow-wrap:anywhere]">{name}</bdi>
                    </th>
                  ))}
                  <th rowSpan={2} scope="col" className="attendance-matrix-action min-w-32 border-s border-emerald-700 px-3 py-2">Actions</th>
                </tr>
                <tr className="bg-emerald-50 text-xs text-emerald-950">
                  {companies.flatMap(({ id }) => ["Iraqi", "Pakistani"].map((label) => (
                    <th key={id + label} scope="col" className="border-b border-s border-emerald-200 px-2 py-2 text-center">{label}</th>
                  )))}
                </tr>
              </thead>
              {dates.map((date, index) => {
                const isToday = date === today;
                const background = index % 2 ? "bg-slate-50" : "bg-white";
                return (
                  <tbody key={date}>
                    <tr id={`attendance-day-${date}`} className="scroll-mt-4 md:scroll-mt-0">
                      <th colSpan={columnCount} scope="rowgroup"
                        className={`border-y px-3 py-2 text-start ${isToday ? "border-emerald-300 bg-emerald-100 text-emerald-950" : "border-slate-200 bg-slate-100 text-slate-900"}`}>
                        <span className="attendance-matrix-date">
                          <time dateTime={date}>{dayFormat.format(new Date(date + "T12:00:00Z"))}</time>
                          {isToday && <span className="text-xs font-semibold text-emerald-800">Today</span>}
                        </span>
                      </th>
                    </tr>
                    {meals.map((meal) => {
                      const editable = canEditMeal(date, meal, today);
                      const label = meal[0].toUpperCase() + meal.slice(1);
                      return (
                        <tr key={meal} className={background}>
                          <th scope="row" className={`attendance-matrix-meal ${background} border-b border-e border-slate-200 text-start font-medium`}>
                            {editable ? (
                              <Link href={attendanceUrl(date, meal, today)} prefetch={false}
                                aria-label={`Open editor for ${label} on ${date}`}
                                className="flex min-h-11 items-center px-3 text-emerald-800 underline underline-offset-2 hover:bg-emerald-50">
                                {label}
                              </Link>
                            ) : <span className="block px-3 py-3">{label}</span>}
                          </th>
                          <RowInputs date={date} meal={meal} editable={editable}
                            companies={companies.map((company) => ({ ...company, ...countsFor(company.id, date, meal) }))} />
                        </tr>
                      );
                    })}
                  </tbody>
                );
              })}
            </table>
          </div>
        </>
      )}
      </section>
    </div>
  );
}

export default function MonthlyAttendancePage({ searchParams }: Props) {
  return <Suspense fallback={<p role="status" className="work-panel p-4 text-slate-600">Loading monthly attendance…</p>}>
    <MatrixContent searchParams={searchParams} />
  </Suspense>;
}
