
"use client";

import {
  useActionState,
  useEffect,
  useState,
} from "react";

import { useRouter } from "next/navigation";
import Link from "next/link";

import {
  Building2,
  CalendarDays,
  CheckCircle2,
  Save,
  Users,
} from "lucide-react";

import {
  saveCompanyAttendance,
  type AttendanceActionState,
} from "./actions";

type Meal = "breakfast" | "lunch" | "dinner";

export type AttendanceCompany = {
  id: string;
  name: string;
  is_active: boolean;
  iraqi: number;
  pakistani: number;
  is_recorded: boolean;
};

export type MealSummary = {
  meal: Meal;
  iraqi: number;
  pakistani: number;
  total: number;
};

type Props = {
  companies: AttendanceCompany[];
  summaries: MealSummary[];
  selectedDate: string;
  selectedMeal: Meal;
  today: string;
};

const initialState: AttendanceActionState = {
  success: false,
  message: "",
};

const meals: { value: Meal; label: string }[] = [
  { value: "breakfast", label: "Breakfast" },
  { value: "lunch", label: "Lunch" },
  { value: "dinner", label: "Dinner" },
];

const inputClass =
  "w-full rounded-xl border border-slate-200 " +
  "bg-white px-4 py-3 text-center text-lg " +
  "font-semibold text-slate-900 outline-none " +
  "focus:border-emerald-600 " +
  "focus:ring-2 focus:ring-emerald-100";

function formatNumber(value: number) {
  return new Intl.NumberFormat("en-US").format(value);
}

function CompanyCard({
  company,
  date,
  meal,
}: {
  company: AttendanceCompany;
  date: string;
  meal: Meal;
}) {
  const router = useRouter();

  const [iraqi, setIraqi] = useState(
    String(company.iraqi)
  );

  const [pakistani, setPakistani] = useState(
    String(company.pakistani)
  );

  const [state, action, pending] = useActionState(
    saveCompanyAttendance,
    initialState
  );

  // Update the form if new data arrives.
 
useEffect(() => {
  const frame = window.requestAnimationFrame(() => {
    setIraqi(String(company.iraqi));
    setPakistani(String(company.pakistani));
  });

  return () => {
    window.cancelAnimationFrame(frame);
  };
}, [company.iraqi, company.pakistani]);

  // Refresh saved totals and status.
  useEffect(() => {
    if (state.success) {
      router.refresh();
    }
  }, [state, router]);

  const total =
    Number(iraqi || 0) +
    Number(pakistani || 0);

  return (
    <article className="space-y-4 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex min-w-0 items-center gap-3">
          <div className="rounded-xl bg-emerald-50 p-3 text-emerald-700">
            <Building2 size={22} />
          </div>

          <h3 className="break-words font-bold text-slate-900">
            {company.name}
          </h3>
        </div>

        <span
          className={`rounded-full px-3 py-1 text-xs font-semibold ${
            !company.is_active
              ? "bg-slate-100 text-slate-600"
              : company.is_recorded
                ? "bg-emerald-50 text-emerald-700"
                : "bg-amber-50 text-amber-800"
          }`}
        >
          {!company.is_active
            ? "Archived"
            : company.is_recorded
              ? "Recorded"
              : "Not Recorded"}
        </span>
      </div>

      {/* Historical inactive company */}
      {!company.is_active ? (
        <div className="space-y-3 rounded-xl bg-slate-50 p-4">
          <p className="text-sm text-slate-600">
            This company is inactive. Historical
            attendance is displayed as read-only.
          </p>

          <div className="grid grid-cols-3 gap-3 text-center">
            <div>
              <p className="text-xs text-slate-500">Iraqi</p>
              <p className="font-bold">{company.iraqi}</p>
            </div>
            <div>
              <p className="text-xs text-slate-500">Pakistani</p>
              <p className="font-bold">{company.pakistani}</p>
            </div>
            <div>
              <p className="text-xs text-slate-500">Total</p>
              <p className="font-bold">
                {company.iraqi + company.pakistani}
              </p>
            </div>
          </div>
        </div>
      ) : (
        <form action={action} className="space-y-4">
          <input
            type="hidden"
            name="date"
            value={date}
          />

          <input
            type="hidden"
            name="meal"
            value={meal}
          />

          <input
            type="hidden"
            name="companyId"
            value={company.id}
          />

          {/* Nationality counts */}
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-2 block text-sm font-semibold text-slate-700">
                Iraqi
              </label>

              <input
                type="number"
                name="iraqi"
                value={iraqi}
                onChange={(event) =>
                  setIraqi(event.target.value)
                }
                min="0"
                max="1000000"
                step="1"
                inputMode="numeric"
                required
                className={inputClass}
              />
            </div>

            <div>
              <label className="mb-2 block text-sm font-semibold text-slate-700">
                Pakistani
              </label>

              <input
                type="number"
                name="pakistani"
                value={pakistani}
                onChange={(event) =>
                  setPakistani(event.target.value)
                }
                min="0"
                max="1000000"
                step="1"
                inputMode="numeric"
                required
                className={inputClass}
              />
            </div>
          </div>

          {/* Company total preview */}
          <div className="flex items-center justify-between rounded-xl bg-emerald-50 p-4">
            <span className="text-sm font-medium text-emerald-800">
              Total People
            </span>

            <span className="text-2xl font-bold text-emerald-950">
              {formatNumber(total)}
            </span>
          </div>

          {state.message && (
            <div
              role="status"
              className={`flex items-center gap-2 rounded-xl p-3 text-sm ${
                state.success
                  ? "bg-emerald-50 text-emerald-800"
                  : "bg-red-50 text-red-700"
              }`}
            >
              {state.success && (
                <CheckCircle2 size={17} />
              )}
              {state.message}
            </div>
          )}

          <button
            type="submit"
            disabled={
              pending ||
              iraqi === "" ||
              pakistani === ""
            }
            className="flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-800 px-4 py-3 font-semibold text-white transition hover:bg-emerald-900 disabled:opacity-50"
          >
            <Save size={18} />
            {pending
              ? "Saving..."
              : company.is_recorded
                ? "Update Attendance"
                : "Save Attendance"}
          </button>
        </form>
      )}
    </article>
  );
}

export default function AttendanceManager({
  companies,
  summaries,
  selectedDate,
  selectedMeal,
  today,
}: Props) {
  const selectedSummary = summaries.find(
    (summary) => summary.meal === selectedMeal
  );

  const activeCompanies = companies.filter(
    (company) => company.is_active
  );

  const recordedCompanies = activeCompanies.filter(
    (company) => company.is_recorded
  );

  const dailyTotal = summaries.reduce(
    (sum, summary) => sum + summary.total,
    0
  );

  return (
    <div className="space-y-6">
      {/* Heading */}
      <div>
        <p className="text-sm font-semibold text-emerald-700">
          Restaurant Operations
        </p>

        <h1 className="mt-1 text-2xl font-bold text-slate-900 sm:text-3xl">
          Meal Attendance
        </h1>

        <p className="mt-2 text-sm text-slate-500">
          Record Iraqi and Pakistani attendance
          for each company and meal.
        </p>
      </div>

      {/* Date and meal selection */}
      <form
        action="/dashboard/attendance"
        method="get"
        className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"
      >
        <div className="flex items-center gap-2">
          <CalendarDays
            size={20}
            className="text-emerald-700"
          />

          <h2 className="font-bold text-slate-900">
            Select Date & Meal
          </h2>
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          <div>
            <label className="mb-2 block text-sm font-semibold text-slate-700">
              Date
            </label>

            <input
              key={selectedDate}
              type="date"
              name="date"
              defaultValue={selectedDate}
              max={today}
              required
              className="w-full rounded-xl border border-slate-200 bg-white px-3 py-3 text-sm"
            />
          </div>

          <div>
            <label className="mb-2 block text-sm font-semibold text-slate-700">
              Meal
            </label>

            <select
              key={selectedMeal}
              name="meal"
              defaultValue={selectedMeal}
              className="w-full rounded-xl border border-slate-200 bg-white px-3 py-3 text-sm"
            >
              {meals.map((meal) => (
                <option
                  key={meal.value}
                  value={meal.value}
                >
                  {meal.label}
                </option>
              ))}
            </select>
          </div>
        </div>

        <button
          type="submit"
          className="w-full rounded-xl bg-emerald-800 px-4 py-3 text-sm font-semibold text-white hover:bg-emerald-900"
        >
          Load Attendance
        </button>
      </form>

      {/* Daily meal summary */}
      <div className="grid grid-cols-3 gap-3">
        {summaries.map((summary) => (
          <div
            key={summary.meal}
            className={`rounded-2xl border p-3 sm:p-5 ${
              selectedMeal === summary.meal
                ? "border-emerald-300 bg-emerald-50"
                : "border-slate-200 bg-white"
            }`}
          >
            <p className="text-xs font-medium capitalize text-slate-600">
              {summary.meal}
            </p>

            <p className="mt-2 text-2xl font-bold text-slate-900">
              {formatNumber(summary.total)}
            </p>

            <p className="mt-1 text-[11px] text-slate-500">
              People
            </p>
          </div>
        ))}
      </div>

      <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
        <div className="flex items-center gap-3">
          <div className="rounded-xl bg-emerald-50 p-3 text-emerald-700">
            <Users size={22} />
          </div>

          <div>
            <p className="text-xs text-slate-500">
              Selected Meal Total
            </p>
            <p className="text-2xl font-bold text-slate-900">
              {formatNumber(selectedSummary?.total ?? 0)}
            </p>
          </div>
        </div>

        <div className="mt-4 grid grid-cols-2 gap-3 border-t border-slate-100 pt-4">
          <div>
            <p className="text-xs text-slate-500">
              Iraqi
            </p>
            <p className="mt-1 font-bold">
              {formatNumber(selectedSummary?.iraqi ?? 0)}
            </p>
          </div>

          <div>
            <p className="text-xs text-slate-500">
              Pakistani
            </p>
            <p className="mt-1 font-bold">
              {formatNumber(selectedSummary?.pakistani ?? 0)}
            </p>
          </div>
        </div>
      </div>

      {/* Company entries */}
      <section className="space-y-4">
        <div>
          <h2 className="text-lg font-bold text-slate-900">
            Company Attendance
          </h2>

          <p className="mt-1 text-sm text-slate-500">
            {recordedCompanies.length} of{" "}
            {activeCompanies.length} active companies
            recorded for {selectedMeal}.
          </p>
        </div>

        {companies.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-6 text-center">
            <Building2
              size={32}
              className="mx-auto text-slate-300"
            />

            <p className="mt-3 font-semibold text-slate-800">
              No companies available
            </p>

            <p className="mt-2 text-sm text-slate-500">
              Register a company before recording attendance.
            </p>

            <Link
              href="/dashboard/companies"
              className="mt-4 inline-block font-semibold text-emerald-700"
            >
              Open Company Management
            </Link>
          </div>
        ) : (
          <div className="grid items-start gap-4 xl:grid-cols-2">
            {companies.map((company) => (
              <CompanyCard
                key={`${selectedDate}-${selectedMeal}-${company.id}`}
                company={company}
                date={selectedDate}
                meal={selectedMeal}
              />
            ))}
          </div>
        )}
      </section>

      <div className="rounded-2xl border border-slate-200 bg-white p-5">
        <p className="text-sm text-slate-500">
          Total attendance across all three meals
        </p>

        <p className="mt-2 text-3xl font-bold text-emerald-900">
          {formatNumber(dailyTotal)}
        </p>

        <p className="mt-2 text-xs text-slate-500">
          This counts meal visits, not unique people.
          Someone attending three meals is counted three times.
          Unrecorded companies are not included in totals.
        </p>
      </div>
    </div>
  );
}
