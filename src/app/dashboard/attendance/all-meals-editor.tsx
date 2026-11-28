"use client";

import { Fragment, useActionState, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import {
  Building2, CalendarDays, CheckCircle2, ChevronLeft, ChevronRight,
  ClipboardCopy, Coffee, Save, Settings2, RotateCcw, UtensilsCrossed,
  Sunrise, Info, type LucideIcon,
} from "lucide-react";
import {
  saveAllMealAttendance,
  type AllMealsSaveState,
} from "./all-meals-actions";

export type Meal = "breakfast" | "lunch" | "dinner";
export type BreakfastMode = "today" | "tomorrow";
export type CompanyAttendanceRow = {
  companyId: string;
  companyName: string;
  meal: Meal;
  iraqi: number | null;
  pakistani: number | null;
};

type Props = {
  date: string;
  today: string;
  tomorrow: string;
  rows: CompanyAttendanceRow[];
  todayBreakfastRows: CompanyAttendanceRow[];
  previousRows: CompanyAttendanceRow[];
  previousTodayRows: CompanyAttendanceRow[];
  pagePath: string;
  month?: string;
  initialTab?: Meal;
  initialBreakfastMode?: BreakfastMode;
};

type Count = { iraqi: string; pakistani: string };
type Counts = Record<string, Count>;
const mealDefinitions: { meal: Meal; title: string; subtitle: string; color: string; icon: LucideIcon }[] = [
  { meal: "breakfast", title: "Breakfast", subtitle: "Selected Breakfast date", color: "bg-emerald-50 text-emerald-800", icon: Sunrise },
  { meal: "lunch", title: "Lunch", subtitle: "Selected date", color: "bg-blue-50 text-blue-800", icon: UtensilsCrossed },
  { meal: "dinner", title: "Dinner", subtitle: "Selected date", color: "bg-orange-50 text-orange-800", icon: Coffee },
];

const initialSaveState: AllMealsSaveState = { success: false, message: "" };
const inputClass = "w-full min-w-0 rounded-lg border border-slate-200 bg-white px-2 py-2.5 text-center text-base font-semibold tabular-nums text-slate-900 outline-none focus:border-emerald-500 focus:ring-2 focus:ring-emerald-100";
const countKey = (company: string, meal: Meal, breakfastMode: BreakfastMode = "tomorrow") =>
  meal === "breakfast" ? `${company}|breakfast|${breakfastMode}` : `${company}|${meal}`;
const num = (value: string | undefined) => Number(value || "0");
const valid = (value: string) => /^(0|[1-9]\d*)$/.test(value) && Number.isSafeInteger(Number(value)) && Number(value) <= 1000000;

function dayShift(day: string, amount: number) {
  const [year, month, date] = day.split("-").map(Number);
  return new Date(Date.UTC(year, month - 1, date + amount)).toISOString().slice(0, 10);
}

function niceDate(day: string) {
  return new Intl.DateTimeFormat("en-GB", {
    weekday: "long", day: "numeric", month: "short", year: "numeric", timeZone: "UTC",
  }).format(new Date(`${day}T12:00:00Z`));
}

function fromRows(rows: CompanyAttendanceRow[], todayBreakfastRows: CompanyAttendanceRow[]) {
  return Object.fromEntries([
    ...rows.map((row) => [
      countKey(row.companyId, row.meal, "tomorrow"),
      { iraqi: String(row.iraqi ?? 0), pakistani: String(row.pakistani ?? 0) },
    ] as const),
    ...todayBreakfastRows.map((row) => [
      countKey(row.companyId, "breakfast", "today"),
      { iraqi: String(row.iraqi ?? 0), pakistani: String(row.pakistani ?? 0) },
    ] as const),
  ]) as Counts;
}

function NumberInput({
  name, value, onChange,
}: {
  name: string;
  value: string;
  onChange: (value: string) => void;
}) {
  return <input
    aria-label={name}
    type="number"
    inputMode="numeric"
    min={0}
    max={1000000}
    step={1}
    required
    value={value}
    onChange={(event) => onChange(event.target.value)}
    onFocus={(event) => event.currentTarget.select()}
    className={inputClass}
  />;
}

export function AllMealsEditor({
  date, today, tomorrow, rows, todayBreakfastRows, previousRows, previousTodayRows,
  pagePath, month, initialTab, initialBreakfastMode,
}: Props) {
  const router = useRouter();
  const [values, setValues] = useState<Counts>(() => fromRows(rows, todayBreakfastRows));
  const [tab, setTab] = useState<Meal>(initialTab ?? "breakfast");
  const [breakfastMode, setBreakfastMode] = useState<BreakfastMode>(initialBreakfastMode ?? "tomorrow");
  const [state, saveAction, pending] = useActionState(saveAllMealAttendance, initialSaveState);
  const original = fromRows(rows, todayBreakfastRows);
  const selectedBreakfastDate = breakfastMode === "today" ? date : tomorrow;
  const selectedRows = rows.map((row) =>
    row.meal === "breakfast" && breakfastMode === "today"
      ? (todayBreakfastRows.find((item) => item.companyId === row.companyId) ?? row)
      : row
  );
  const breakfastTitle = breakfastMode === "today"
    ? (date === today ? "Today Breakfast" : "Selected Date Breakfast")
    : (date === today ? "Tomorrow Breakfast" : "Next Day Breakfast");
  const titleFor = (meal: Meal) => meal === "breakfast"
    ? breakfastTitle : meal === "lunch" ? "Lunch" : "Dinner";
  const companies = rows.filter((row) => row.meal === "lunch");
  const applicablePrevious = breakfastMode === "today" ? previousTodayRows : previousRows;
  const previous = fromRows(applicablePrevious, []);
  const hasPrevious = applicablePrevious.some((row) => row.iraqi !== null || row.pakistani !== null);
  const edited = selectedRows.reduce((count, row) => {
    const key = countKey(row.companyId, row.meal, breakfastMode);
    return count + (values[key]?.iraqi === original[key]?.iraqi &&
      values[key]?.pakistani === original[key]?.pakistani ? 0 : 1);
  }, 0);
  const allEdited = Object.keys(original).some((key) =>
    values[key]?.iraqi !== original[key]?.iraqi ||
    values[key]?.pakistani !== original[key]?.pakistani
  );
  const invalid = selectedRows.some((row) => {
    const current = values[countKey(row.companyId, row.meal, breakfastMode)];
    return !current || !valid(current.iraqi) || !valid(current.pakistani);
  });
  const payload = selectedRows.map((row) => ({
    company_id: row.companyId,
    attendance_date: row.meal === "breakfast" ? selectedBreakfastDate : date,
    meal: row.meal,
    iraqi: num(values[countKey(row.companyId, row.meal, breakfastMode)]?.iraqi),
    pakistani: num(values[countKey(row.companyId, row.meal, breakfastMode)]?.pakistani),
  }));
  const sums = Object.fromEntries(mealDefinitions.map(({ meal }) => [
    meal,
    selectedRows.filter((row) => row.meal === meal).reduce((sum, row) => {
      const current = values[countKey(row.companyId, row.meal, breakfastMode)];
      return sum + num(current?.iraqi) + num(current?.pakistani);
    }, 0),
  ])) as Record<Meal, number>;
  const recorded = selectedRows.filter((row) => row.iraqi !== null && row.pakistani !== null).length;

  useEffect(() => {
    if (state.success) router.refresh();
  }, [state.success, router]);

  function change(companyId: string, meal: Meal, nationality: "iraqi" | "pakistani", value: string) {
    const key = countKey(companyId, meal, breakfastMode);
    setValues((current) => ({
      ...current,
      [key]: { ...current[key], [nationality]: value },
    }));
  }

  function goTo(day: string) {
    if (allEdited && !window.confirm("You have unsaved attendance edits. Change date and discard those edits?")) return;
    const params = new URLSearchParams();
    if (month) params.set("month", day.slice(0, 7));
    params.set("date", day);
    params.set("breakfast", breakfastMode);
    router.push(`${pagePath}?${params.toString()}#all-meals-entry`);
  }

  function resetAll() {
    if (!window.confirm("Set the selected Breakfast, Lunch, and Dinner entries to zero? They will not be saved until you click Save All Attendance.")) return;
    setValues((current) => ({
      ...current,
      ...Object.fromEntries(selectedRows.map((row) => [
        countKey(row.companyId, row.meal, breakfastMode),
        { iraqi: "0", pakistani: "0" },
      ])),
    }));
  }

  function copyPrevious() {
    if (!window.confirm("Copy the previous day's saved numbers into this form? Existing unsaved values will be replaced. Nothing is saved until you click Save All Attendance.")) return;
    setValues((current) => ({
      ...current,
      ...Object.fromEntries(selectedRows.map((row) => {
        const key = countKey(row.companyId, row.meal, breakfastMode);
        const previousKey = countKey(row.companyId, row.meal, "tomorrow");
        return [key, previous[previousKey] ?? { iraqi: "0", pakistani: "0" }];
      })),
    }));
  }

  return (
    <section id="all-meals-entry" className="scroll-mt-24 space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="text-sm font-semibold text-emerald-700">Restaurant Operations</p>
          <h2 className="mt-1 text-2xl font-extrabold text-slate-950 sm:text-3xl">All Meals Attendance Entry</h2>
          <p className="mt-1 text-sm text-slate-500">Enter Lunch, Dinner, and either today&apos;s or tomorrow&apos;s Breakfast. Save everything once.</p>
        </div>
        <Link href="/dashboard/companies" className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50">
          <Settings2 size={16} /> Manage Companies
        </Link>
      </div>

      <div className="flex items-center gap-2 rounded-2xl border border-slate-200 bg-white p-2 shadow-sm sm:max-w-xl">
        <button type="button" aria-label="Previous date" disabled={date <= "2000-01-01"} onClick={() => goTo(dayShift(date, -1))}
          className="shrink-0 rounded-xl border border-slate-200 p-3 text-emerald-800 hover:bg-emerald-50 disabled:opacity-30"><ChevronLeft size={20} /></button>
        <label className="flex min-w-0 flex-1 items-center justify-center gap-2 rounded-xl bg-emerald-50 px-2 py-2 text-emerald-950">
          <CalendarDays size={18} className="hidden shrink-0 sm:block" />
          <span className="sr-only">Attendance date</span>
          <input type="date" value={date} min="2000-01-01" max={today} onChange={(event) => event.target.value && goTo(event.target.value)}
            className="w-full max-w-[190px] bg-transparent text-center text-sm font-bold outline-none sm:text-base" />
        </label>
        <button type="button" aria-label="Next date" disabled={date >= today} onClick={() => goTo(dayShift(date, 1))}
          className="shrink-0 rounded-xl border border-slate-200 p-3 text-emerald-800 hover:bg-emerald-50 disabled:cursor-not-allowed disabled:opacity-30"><ChevronRight size={20} /></button>
      </div>

      {/* The choice applies to Breakfast only; Lunch and Dinner stay on the selected day. */}
      <div className="rounded-2xl border border-emerald-200 bg-white p-4 shadow-sm">
        <p className="text-sm font-bold text-slate-900">Breakfast date</p>
        <p className="mt-1 text-xs text-slate-500">Choose which morning to enter. Both dates have separate values. Only the highlighted Breakfast date is included when you click Save All Attendance.</p>
        <div className="mt-3 grid grid-cols-2 gap-2">
          <button type="button" onClick={() => setBreakfastMode("today")}
            aria-pressed={breakfastMode === "today"}
            className={`min-w-0 rounded-xl border px-2 py-3 text-center transition sm:px-4 ${breakfastMode === "today" ? "border-emerald-700 bg-emerald-50 text-emerald-900 ring-1 ring-emerald-600" : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50"}`}>
            <span className="block text-sm font-bold">{date === today ? "Today Breakfast" : "Selected Date Breakfast"}</span>
            <span className="mt-1 block text-xs">{niceDate(date)}</span>
          </button>
          <button type="button" onClick={() => setBreakfastMode("tomorrow")}
            aria-pressed={breakfastMode === "tomorrow"}
            className={`min-w-0 rounded-xl border px-2 py-3 text-center transition sm:px-4 ${breakfastMode === "tomorrow" ? "border-emerald-700 bg-emerald-50 text-emerald-900 ring-1 ring-emerald-600" : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50"}`}>
            <span className="block text-sm font-bold">{date === today ? "Tomorrow Breakfast" : "Next Day Breakfast"}</span>
            <span className="mt-1 block text-xs">{niceDate(tomorrow)}</span>
          </button>
        </div>
        <p className="mt-3 text-xs font-semibold text-emerald-800">Saving: {breakfastTitle} ({selectedBreakfastDate}) + Lunch & Dinner ({date}).</p>
      </div>

      <div className="grid grid-cols-3 gap-1 rounded-xl border border-slate-200 bg-white p-1 md:hidden">
        {mealDefinitions.map(({ meal, title, icon: Icon }) => (
          <button key={meal} type="button" onClick={() => setTab(meal)}
            aria-pressed={tab === meal}
            className={`flex min-w-0 flex-col items-center justify-center gap-1 rounded-lg px-1 py-2.5 text-center text-[11px] font-semibold ${tab === meal ? "bg-emerald-800 text-white" : "text-slate-700"}`}>
            <Icon size={18} /> <span>{meal === "breakfast" ? "Breakfast" : title}</span>
          </button>
        ))}
      </div>

      <div className="grid min-w-0 gap-4 xl:grid-cols-[minmax(0,1fr)_265px]">
        <div className="min-w-0 overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
          <div className="border-b border-slate-100 px-4 py-4 sm:px-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="font-bold text-slate-950">Quick Attendance Entry</h3>
              <span className="rounded-full bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-700">{companies.length} companies</span>
            </div>
            <p className="mt-1 text-xs text-slate-500">{breakfastTitle}: {niceDate(selectedBreakfastDate)} · Lunch & Dinner: {niceDate(date)}</p>
          </div>
          {companies.length === 0 ? <div className="p-7 text-center text-sm text-slate-600">No active companies found. Add companies first.</div> : <>
            {/* Desktop: all six nationality inputs on one row per company. */}
            <div className="hidden overflow-x-auto md:block">
              <table className="w-full min-w-[750px] border-collapse text-sm">
                <thead>
                  <tr className="bg-slate-50 text-slate-900">
                    <th rowSpan={2} className="min-w-[145px] border-r border-slate-100 px-4 py-3 text-left">Company</th>
                    {mealDefinitions.map(({ meal, color }) => <th key={meal} colSpan={2} className={`px-3 py-3 text-center font-bold ${color}`}>{titleFor(meal)}</th>)}
                  </tr>
                  <tr className="bg-slate-50 text-xs text-slate-600">
                    {mealDefinitions.map(({ meal }) => <Fragment key={meal}>
                      <th className="px-2 py-2">Iraqi</th>
                      <th className="px-2 py-2">Pakistani</th>
                    </Fragment>)}
                  </tr>
                </thead>
                <tbody>
                  {companies.map((company) => <tr key={company.companyId} className="border-t border-slate-100">
                    <th scope="row" className="px-3 py-3 text-left font-semibold text-slate-900">
                      <span className="inline-flex items-center gap-2"><Building2 size={16} className="shrink-0 text-emerald-700" />{company.companyName}</span>
                    </th>
                    {mealDefinitions.map(({ meal }) => {
                      const key = countKey(company.companyId, meal, breakfastMode);
                      const current = values[key] ?? { iraqi: "0", pakistani: "0" };
                      return <Fragment key={meal}>
                        <td className="px-1.5 py-3"><NumberInput name={`${company.companyName} ${meal} Iraqi`} value={current.iraqi} onChange={(value) => change(company.companyId, meal, "iraqi", value)} /></td>
                        <td className="px-1.5 py-3"><NumberInput name={`${company.companyName} ${meal} Pakistani`} value={current.pakistani} onChange={(value) => change(company.companyId, meal, "pakistani", value)} /></td>
                      </Fragment>;
                    })}
                  </tr>)}
                </tbody>
              </table>
            </div>
            {/* Mobile: switch meals without losing numbers entered in other tabs. */}
            <div className="grid gap-3 p-3 md:hidden">
              {companies.map((company) => {
                const originalRow = selectedRows.find((row) => row.companyId === company.companyId && row.meal === tab);
                const key = countKey(company.companyId, tab, breakfastMode);
                const current = values[key] ?? { iraqi: "0", pakistani: "0" };
                return <article key={company.companyId} className="rounded-xl border border-slate-200 p-3">
                  <div className="mb-3 flex items-center justify-between gap-2">
                    <span className="inline-flex min-w-0 items-center gap-2 font-bold text-slate-900"><Building2 size={17} className="shrink-0 text-emerald-700" /><span className="break-words">{company.companyName}</span></span>
                    <span className={`shrink-0 rounded-full px-2 py-1 text-[10px] font-bold ${(originalRow?.iraqi !== null && originalRow?.pakistani !== null) ? "bg-emerald-50 text-emerald-800" : "bg-amber-50 text-amber-800"}`}>
                      {(originalRow?.iraqi !== null && originalRow?.pakistani !== null) ? "Recorded" : "Not recorded"}
                    </span>
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <label className="min-w-0 space-y-1"><span className="block text-xs font-semibold text-slate-600">Iraqi</span><NumberInput name={`${company.companyName} ${tab} Iraqi`} value={current.iraqi} onChange={(value) => change(company.companyId, tab, "iraqi", value)} /></label>
                    <label className="min-w-0 space-y-1"><span className="block text-xs font-semibold text-slate-600">Pakistani</span><NumberInput name={`${company.companyName} ${tab} Pakistani`} value={current.pakistani} onChange={(value) => change(company.companyId, tab, "pakistani", value)} /></label>
                  </div>
                  <p className="mt-2 text-right text-xs font-medium text-emerald-700">Total: {(num(current.iraqi) + num(current.pakistani)).toLocaleString("en-US")}</p>
                </article>;
              })}
            </div>
          </>}
          <div className="border-t border-slate-100 px-4 py-3 text-xs text-slate-500">
            Default inputs are <strong>0</strong> when a record is missing. Saved values remain unchanged until you submit.
          </div>
        </div>

        <aside className="space-y-4">
          <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
            <h3 className="flex items-center gap-2 font-bold text-slate-950"><Settings2 size={18} className="text-emerald-700" /> Bulk Actions</h3>
            <p className="mt-1 text-xs text-slate-500">These buttons edit the form only, not Supabase.</p>
            <div className="mt-4 grid gap-2">
              <button type="button" onClick={resetAll} className="flex items-center justify-center gap-2 rounded-xl border border-slate-200 px-3 py-3 text-sm font-semibold text-slate-700 hover:bg-slate-50"><RotateCcw size={16} /> Set Displayed Meals to Zero</button>
              <button type="button" onClick={copyPrevious} disabled={!hasPrevious} className="flex items-center justify-center gap-2 rounded-xl border border-slate-200 px-3 py-3 text-sm font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-40"><ClipboardCopy size={16} /> Copy Previous Day</button>
            </div>
          </div>
          <div className="rounded-2xl border border-emerald-100 bg-emerald-50/60 p-4 shadow-sm">
            <h3 className="font-bold text-slate-950">Entry Summary</h3>
            <div className="mt-3 space-y-2 text-sm">
              {mealDefinitions.map(({ meal, icon: Icon }) => <div key={meal} className="flex items-center justify-between gap-2 rounded-lg bg-white px-3 py-2">
                <span className="inline-flex items-center gap-2 text-slate-700"><Icon size={16} className="text-emerald-700" />{titleFor(meal)}</span>
                <strong className="tabular-nums text-slate-900">{sums[meal].toLocaleString("en-US")}</strong>
              </div>)}
              <div className="flex items-center justify-between rounded-xl bg-emerald-100 px-3 py-3 text-emerald-950"><strong>Combined meal visits</strong><strong className="tabular-nums">{(sums.breakfast + sums.lunch + sums.dinner).toLocaleString("en-US")}</strong></div>
            </div>
            <p className="mt-2 text-xs text-emerald-800">Meal visits are not unique people.</p>
          </div>
        </aside>
      </div>

      <form action={saveAction} className="sticky bottom-[80px] z-10 rounded-2xl border border-slate-200 bg-white/95 p-3 shadow-lg backdrop-blur md:static md:shadow-sm">
        <input type="hidden" name="base_date" value={date} />
        <input type="hidden" name="entries" value={JSON.stringify(payload)} />
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="flex items-center gap-2 text-xs font-medium text-slate-600"><Info size={17} className="text-emerald-700" />{recorded}/{rows.length} entries recorded · {edited} edited · 0 allowed</p>
          <button type="submit" disabled={pending || invalid || rows.length === 0} className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-800 px-5 py-3.5 font-bold text-white hover:bg-emerald-900 disabled:cursor-not-allowed disabled:opacity-50 sm:w-auto">
            <Save size={19} />{pending ? "Saving all..." : "Save All Attendance"}
          </button>
        </div>
        {state.message && <p role="status" className={`mt-3 flex items-start gap-2 rounded-lg p-3 text-sm ${state.success ? "bg-emerald-50 text-emerald-800" : "bg-red-50 text-red-800"}`}>
          {state.success && <CheckCircle2 size={17} className="mt-0.5 shrink-0" />}{state.message}
        </p>}
        {invalid && <p className="mt-2 text-xs text-red-700">Every field must be a whole number between 0 and 1,000,000.</p>}
      </form>
    </section>
  );
}
