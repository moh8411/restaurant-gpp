
import { Fragment, Suspense } from "react";
import Link from "next/link";
import { AllMealsPanel } from "../all-meals-panel";
import { connection } from "next/server";
import {
  AlertTriangle, ArrowLeft, ArrowRight, CalendarDays,
  CheckCircle2, Clock3, Pencil, UsersRound,
} from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { requireSuperAdmin } from "@/lib/auth/require-super-admin";

type Props = { searchParams: Promise<{ month?: string | string[]; date?: string | string[]; meal?: string | string[]; breakfast?: string | string[] }> };
type Company = { id: string; name: string };
type Counts = { iraqi: number | null; pakistani: number | null };
type Status = "Recorded" | "Partial" | "Missing" | "Pending" | "Upcoming";
const meals = ["breakfast", "lunch", "dinner"] as const;

function todayBaghdad() {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: "Asia/Baghdad", year: "numeric",
    month: "2-digit", day: "2-digit",
  }).formatToParts(new Date());
  const get = (key: string) => parts.find((p) => p.type === key)?.value ?? "";
  return `${get("year")}-${get("month")}-${get("day")}`;
}

function monthShift(month: string, change: number) {
  const year = Number(month.slice(0, 4));
  const number = Number(month.slice(5));
  return new Date(Date.UTC(year, number - 1 + change, 1))
    .toISOString().slice(0, 7);
}

function keyFor(company: string, date: string, meal: string) {
  return `${company}|${date}|${meal}`;
}

function dateShift(day: string, shift: number) {
  const [year, month, date] = day.split("-").map(Number);
  return new Date(Date.UTC(year, month - 1, date + shift)).toISOString().slice(0, 10);
}

function validDate(day: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(day)) return false;
  const parsed = new Date(`${day}T12:00:00Z`);
  return !Number.isNaN(parsed.getTime()) && parsed.toISOString().slice(0, 10) === day;
}

function attendanceUrl(date: string, meal: string, today: string, company?: string) {
  // Historical/today Breakfast opens on its actual date.
  // Tomorrow Breakfast opens on today's base date with the next-day choice.
  const isNextBreakfast = meal === "breakfast" && date === dateShift(today, 1);
  const baseDate = isNextBreakfast ? today : date;
  const params = new URLSearchParams({
    date: baseDate,
    month: baseDate.slice(0, 7),
    meal,
  });
  if (meal === "breakfast") params.set("breakfast", isNextBreakfast ? "tomorrow" : "today");
  if (company) params.set("company", company);
  return `/dashboard/attendance/monthly?${params.toString()}#all-meals-entry`;
}

function getStatus(c: Counts, date: string, today: string): Status {
  const iraqi = c.iraqi !== null;
  const pakistani = c.pakistani !== null;
  if (iraqi && pakistani) return "Recorded";
  if (iraqi || pakistani) return "Partial";
  if (date > today) return "Upcoming";
  return date === today ? "Pending" : "Missing";
}

const statusClass: Record<Status, string> = {
  Recorded: "bg-emerald-50 text-emerald-800 border-emerald-100",
  Partial: "bg-amber-50 text-amber-800 border-amber-100",
  Missing: "bg-red-50 text-red-700 border-red-100",
  Pending: "bg-blue-50 text-blue-700 border-blue-100",
  Upcoming: "bg-slate-50 text-slate-500 border-slate-100",
};

async function MatrixContent({ searchParams }: Props) {
  await connection();
  await requireSuperAdmin();

  const today = todayBaghdad();
  const query = await searchParams;
  const month = typeof query.month === "string"
    ? query.month : today.slice(0, 7);

  if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(month) ||
      Number(month.slice(0, 4)) < 2000 ||
      Number(month.slice(0, 4)) > 2100) {
    return <div className="rounded-xl border bg-white p-6">
      Invalid month. <Link href="/dashboard/attendance/monthly"
        className="font-semibold text-emerald-700 underline">Return to today</Link>
    </div>;
  }

  const year = Number(month.slice(0, 4));
  const monthNumber = Number(month.slice(5));
  const daysInMonth = new Date(Date.UTC(year, monthNumber, 0)).getUTCDate();
  const dates = Array.from({ length: daysInMonth }, (_, i) =>
    `${month}-${String(i + 1).padStart(2, "0")}`);
  const requestedDate = typeof query.date === "string" ? query.date : "";
  const defaultDate = month === today.slice(0, 7)
    ? today
    : dates[dates.length - 1] < today ? dates[dates.length - 1] : today;
  const requestedTomorrowBreakfast = query.meal === "breakfast" &&
    requestedDate === dateShift(today, 1);
  const entryDate = requestedTomorrowBreakfast
    ? today
    : validDate(requestedDate) && requestedDate <= today
      ? requestedDate
      : defaultDate;
  const initialTab = query.meal === "breakfast" || query.meal === "lunch" || query.meal === "dinner"
    ? query.meal : undefined;
  const initialBreakfastMode = query.breakfast === "today" || query.breakfast === "tomorrow"
    ? query.breakfast
    : initialTab === "breakfast" && !requestedTomorrowBreakfast
      ? "today"
      : "tomorrow";
  const monthLabel = new Intl.DateTimeFormat("en-US", {
    month: "long", year: "numeric", timeZone: "UTC",
  }).format(new Date(`${month}-01T12:00:00Z`));

  const supabase = await createClient();
  const companyResult = await supabase.from("companies")
    .select("id,name").eq("is_active", true).order("name");
  if (companyResult.error) {
    console.error("Company read failed:", companyResult.error.message);
    return <p className="rounded-xl bg-red-50 p-5 text-red-700">
      Unable to load companies. Check your database permissions.
    </p>;
  }
  const companies: Company[] = companyResult.data ?? [];

  // Page through results: a large month may exceed Supabase's row limit.
  const records = new Map<string, Counts>();
  let offset = 0;
  while (true) {
    const { data, error } = await supabase.from("meal_attendance")
      .select("id,attendance_date,company_id,meal,nationality,person_count")
      .gte("attendance_date", `${month}-01`)
      .lte("attendance_date", dates[dates.length - 1])
      .order("id", { ascending: true })
      .range(offset, offset + 999);

    if (error) {
      console.error("Attendance read failed:", error.message);
      return <p className="rounded-xl bg-red-50 p-5 text-red-700">
        Unable to load attendance. Check your database permissions.
      </p>;
    }
    for (const row of data ?? []) {
      const key = keyFor(row.company_id, row.attendance_date, row.meal);
      const value = records.get(key) ?? { iraqi: null, pakistani: null };
      if (row.nationality === "iraqi") value.iraqi = row.person_count;
      if (row.nationality === "pakistani") value.pakistani = row.person_count;
      records.set(key, value);
    }
    if ((data ?? []).length < 1000) break;
    offset += 1000;
  }

  let recorded = 0, missing = 0, pendingToday = 0;
  for (const date of dates) for (const meal of meals) for (const company of companies) {
    const c = records.get(keyFor(company.id, date, meal)) ??
      { iraqi: null, pakistani: null };
    const status = getStatus(c, date, today);
    if (status === "Recorded") recorded++;
    else if (date < today) missing++; // Includes partial past records.
    else if (date === today) pendingToday++;
  }

  const metrics = [
    { label: "Recorded", value: recorded, icon: CheckCircle2,
      style: "bg-emerald-100 text-emerald-700" },
    { label: "Missing", value: missing, icon: AlertTriangle,
      style: "bg-red-100 text-red-700" },
    { label: "Pending Today", value: pendingToday, icon: Clock3,
      style: "bg-blue-100 text-blue-700" },
  ];

  return <div className="space-y-6">
    <div className="flex flex-wrap items-center justify-between gap-4">
      <div className="flex items-center gap-3">
        <div className="rounded-2xl bg-emerald-100 p-3 text-emerald-800">
          <CalendarDays size={28} />
        </div>
        <div>
          <h1 className="text-2xl font-bold text-slate-950 sm:text-3xl">
            Monthly Attendance
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            Daily Attendance Matrix — Iraqi, Pakistani, and Total by company
          </p>
        </div>
      </div>
      <Link href="/dashboard/attendance"
        className="inline-flex items-center gap-2 rounded-xl border border-emerald-200 px-4 py-3 text-sm font-semibold text-emerald-800 hover:bg-emerald-50">
        <Pencil size={16} /> Daily Attendance Form
      </Link>
    </div>

    <div className="grid gap-3 sm:grid-cols-3">
      {metrics.map(({ label, value, icon: Icon, style }) =>
        <div key={label} className="flex items-center gap-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className={`rounded-xl p-3 ${style}`}><Icon size={24} /></div>
          <div><p className="text-sm text-slate-500">{label}</p>
            <p className="mt-1 text-3xl font-bold tabular-nums text-slate-950">{value}</p>
          </div>
        </div>)}
    </div>

    <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
      <p className="flex items-center gap-2 text-sm font-medium text-slate-700">
        <UsersRound size={19} className="text-emerald-700" />
        {companies.length} active companies
      </p>
      <form method="get" action="/dashboard/attendance/monthly"
        className="flex flex-wrap items-center gap-2">
        <Link href={`?month=${monthShift(month, -1)}`}
          aria-label="Previous month"
          className="rounded-lg border border-slate-200 p-3 text-slate-700 hover:bg-slate-50">
          <ArrowLeft size={17} />
        </Link>
        <input key={month} name="month" type="month" defaultValue={month}
          min="2000-01" max="2100-12" required
          aria-label="Month"
          className="rounded-lg border border-slate-200 px-3 py-2.5 text-sm" />
        <button type="submit"
          className="rounded-lg bg-emerald-800 px-4 py-3 text-sm font-semibold text-white hover:bg-emerald-900">
          Load
        </button>
        <Link href={`?month=${monthShift(month, 1)}`}
          aria-label="Next month"
          className="rounded-lg border border-slate-200 p-3 text-slate-700 hover:bg-slate-50">
          <ArrowRight size={17} />
        </Link>
      </form>
    </div>

    {/* Enter Lunch, Dinner, and the chosen Breakfast date together. */}
    <Suspense fallback={<div className="animate-pulse rounded-2xl bg-slate-100 p-6 text-sm text-slate-500">Loading all-meals entry...</div>}>
      <AllMealsPanel
        selectedDate={entryDate}
        pagePath="/dashboard/attendance/monthly"
        month={month}
        initialTab={initialTab}
        initialBreakfastMode={initialBreakfastMode}
      />
    </Suspense>

    <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
      <div className="border-b border-slate-100 p-5">
        <h2 className="text-xl font-bold text-slate-950">
          Daily Attendance Matrix — {monthLabel}
        </h2>
        <p className="mt-2 text-sm text-slate-500">
          All active companies appear side by side. Click a status or row action
          to edit its date in the All Meals form above. Missing input values start at 0.
        </p>
      </div>
      {companies.length === 0 ?
        <p className="p-6 text-sm text-slate-600">
          No active companies. Add one under <Link href="/dashboard/companies"
          className="font-semibold text-emerald-800 underline">Companies</Link>.
        </p>
        : <div className="overflow-x-auto">
          <table className="w-max min-w-full border-collapse text-sm">
            <thead>
              <tr className="bg-slate-100 text-slate-900">
                <th rowSpan={2} className="min-w-[125px] border border-slate-200 px-4 py-3 text-left">Date</th>
                <th rowSpan={2} className="min-w-[110px] border border-slate-200 px-4 py-3 text-left">Meal</th>
                {companies.map((company, i) => <th key={company.id} colSpan={4}
                  className={`border border-slate-200 px-4 py-4 text-center font-bold ${i % 2 ?
                    "bg-emerald-100 text-emerald-900" : "bg-blue-100 text-blue-900"}`}>
                  {company.name}
                </th>)}
                <th rowSpan={2} className="min-w-[160px] border border-slate-200 px-4 py-3">Actions</th>
              </tr>
              <tr className="bg-slate-50 text-xs text-slate-700">
                {companies.map((company, i) =>
                  ["Iraqi", "Pakistani", "Total", "Status"].map((header) =>
                    <th key={`${company.id}-${header}`}
                      className={`border border-slate-200 px-3 py-3 text-center ${
                        i % 2 ? "bg-emerald-50" : "bg-blue-50"} ${
                        header === "Status" ? "min-w-[145px]" : "min-w-[85px]"}`}>
                      {header}
                    </th>))}
              </tr>
            </thead>
            <tbody>
              {dates.flatMap((date) => meals.map((meal, mealIndex) =>
                <tr key={`${date}-${meal}`}
                  className={`border-b border-slate-100 ${date === today ?
                    "bg-blue-50/40" : "hover:bg-slate-50"}`}>
                  {mealIndex === 0 && <th rowSpan={3} scope="rowgroup"
                    className="border-r border-slate-200 px-4 py-4 text-left font-semibold tabular-nums text-slate-800">
                    {date}
                    {date === today && <span className="mt-1 block text-xs text-blue-700">Today</span>}
                  </th>}
                  <th className="border-r border-slate-200 px-4 py-4 text-left font-medium text-slate-700">
                    {meal[0].toUpperCase() + meal.slice(1)}
                  </th>
                  {companies.map((company) => {
                    const c = records.get(keyFor(company.id, date, meal)) ??
                      { iraqi: null, pakistani: null };
                    const status = getStatus(c, date, today);
                    const total = c.iraqi === null && c.pakistani === null ? "—" :
                      (c.iraqi ?? 0) + (c.pakistani ?? 0);
                    return <Fragment key={company.id}>
                      <td className="border-r border-slate-100 px-3 py-3 text-center tabular-nums">{c.iraqi ?? "—"}</td>
                      <td className="border-r border-slate-100 px-3 py-3 text-center tabular-nums">{c.pakistani ?? "—"}</td>
                      <td className="border-r border-slate-100 px-3 py-3 text-center font-bold tabular-nums">{total}</td>
                      <td className="border-r border-slate-200 px-2 py-2 text-center">
                        <div className={`rounded-lg border px-2 py-2 ${statusClass[status]}`}>
                          <p className="text-xs font-bold">{status}</p>
                          {(status !== "Upcoming" || (date === dateShift(today, 1) && meal === "breakfast")) && <Link
                            href={attendanceUrl(date, meal, today, company.id)}
                            className="mt-1 inline-block text-[11px] font-semibold underline underline-offset-2">
                            {status === "Recorded" ? "Review / Edit" : "Enter Attendance"}
                          </Link>}
                        </div>
                      </td>
                    </Fragment>;
                  })}
                  <td className="px-3 py-3 text-center">
                    {date > today && !(date === dateShift(today, 1) && meal === "breakfast")
                      ? <span className="text-xs text-slate-400">Not due</span>
                      : <Link href={attendanceUrl(date, meal, today)}
                        className="inline-flex items-center gap-2 whitespace-nowrap rounded-lg bg-blue-700 px-3 py-2 text-xs font-semibold text-white hover:bg-blue-800">
                        <Pencil size={13} /> Enter Attendance
                      </Link>}
                  </td>
                </tr>))}
            </tbody>
          </table>
        </div>}
    </section>
    <p className="text-xs text-slate-500">
      Missing means no saved nationality rows; Partial means only one nationality
      was saved. A saved count of zero is a valid recorded value. The attendance
      links open the All Meals editor with Today or Next Day Breakfast selected according to the date.
    </p>
  </div>;
}

export default function MonthlyAttendancePage({ searchParams }: Props) {
  return <Suspense fallback={<div className="animate-pulse rounded-2xl bg-slate-100 p-8 text-slate-500">
    Loading monthly attendance...
  </div>}>
    <MatrixContent searchParams={searchParams} />
  </Suspense>;
}
