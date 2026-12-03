"use client";

import Link from "next/link";
import { useActionState, useEffect } from "react";
import {
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  Download,
  Save,
  CircleAlert,
  CheckCircle2,
  Clock3,
} from "lucide-react";

import {
  saveMonthlyMealRow,
  type SaveMealRowState,
} from "./actions";

const initialState: SaveMealRowState = { success: false, message: "" };

type GroupColumn = {
  id: string;
  name: string;
};

export type CompanyColumn = {
  id: string;
  name: string;
  groups: GroupColumn[];
};

type MealStatus =
  | "recorded"
  | "partial"
  | "missing";

export type MealRow = {
  rowId: string;
  date: string;
  dateLabel: string;
  meal: "breakfast" | "lunch" | "dinner";
  mealLabel: string;
  status: MealStatus;
  values: Record<string, Record<string, string>>;
};

function statusBadge(status: MealStatus) {
  if (status === "recorded") {
    return (
      <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2.5 py-1 text-xs font-semibold text-emerald-800">
        <CheckCircle2 size={14} />
        Recorded
      </span>
    );
  }

  if (status === "partial") {
    return (
      <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2.5 py-1 text-xs font-semibold text-amber-800">
        <CircleAlert size={14} />
        Partial
      </span>
    );
  }

  return (
    <span className="inline-flex items-center gap-1 rounded-full bg-rose-100 px-2.5 py-1 text-xs font-semibold text-rose-800">
      <Clock3 size={14} />
      Missing
    </span>
  );
}

function RowForm({
  row,
  companies,
}: {
  row: MealRow;
  companies: CompanyColumn[];
}) {
  const [state, action, pending] = useActionState<
    SaveMealRowState,
    FormData
  >(saveMonthlyMealRow, initialState);

  const formId = `row-form-${row.rowId}`;

  return (
    <tr
      id={row.rowId}
      className="border-b border-slate-200 align-top"
    >
      <td className="whitespace-nowrap bg-white px-4 py-3 font-medium text-slate-900 sm:sticky sm:left-0 sm:z-10">
        {row.dateLabel}
      </td>

      <td className="whitespace-nowrap bg-white px-4 py-3 font-semibold text-slate-700 sm:sticky sm:left-[150px] sm:z-10">
        {row.mealLabel}
      </td>

      {companies.map((company) =>
        company.groups.map((group) => (
          <td
            key={`${company.id}-${group.id}`}
            className="px-2 py-3"
          >
            <input
              form={formId}
              type="number"
              min={0}
              step={1}
              inputMode="numeric"
              name={`count:${company.id}:${group.id}`}
              defaultValue={
                row.values[company.id]?.[group.id] ?? "0"
              }
              className="w-20 rounded-lg border border-slate-300 bg-white px-2 py-2 text-center text-sm outline-none focus:border-emerald-600 focus:ring-2 focus:ring-emerald-100"
            />
          </td>
        ))
      )}

      <td className="px-4 py-3">
        {statusBadge(row.status)}
      </td>

      <td className="px-4 py-3">
        <form
          id={formId}
          action={action}
          className="space-y-2"
        >
          <input
            type="hidden"
            name="attendance_date"
            value={row.date}
          />

          <input
            type="hidden"
            name="meal"
            value={row.meal}
          />

          <button
            type="submit"
            disabled={pending}
            className="inline-flex min-h-10 items-center gap-2 rounded-lg bg-emerald-800 px-3 py-2 text-sm font-semibold text-white hover:bg-emerald-900 disabled:opacity-50"
          >
            <Save size={15} />
            {pending ? "Saving..." : "Save Row"}
          </button>

          {state.message ? (
            <p
              className={`text-xs ${
                state.success
                  ? "text-emerald-700"
                  : "text-red-700"
              }`}
            >
              {state.message}
            </p>
          ) : null}
        </form>
      </td>
    </tr>
  );
}

export default function MonthlyMealAttendance({
  monthLabel,
  monthValue,
  prevMonthValue,
  nextMonthValue,
  todayRowId,
  companies,
  rows,
  recordedCount,
  partialCount,
  missingCount,
}: {
  monthLabel: string;
  monthValue: string;
  prevMonthValue: string;
  nextMonthValue: string;
  todayRowId: string;
  companies: CompanyColumn[];
  rows: MealRow[];
  recordedCount: number;
  partialCount: number;
  missingCount: number;
}) {
  useEffect(() => {
    const rowId = window.location.hash.slice(1);
    if (rowId.startsWith(monthValue + "-")) {
      // The table may finish streaming after navigation handles the fragment.
      document.getElementById(rowId)?.scrollIntoView({ block: "center", inline: "nearest" });
    }
  }, [monthValue]);

  const goToToday = () => {
    const element = document.getElementById(todayRowId);
    if (element) {
      element.scrollIntoView({
        behavior: "smooth",
        block: "center",
      });
    }
  };

  return (
    <div className="space-y-5">
      <div className="rounded-2xl bg-white p-5 shadow-sm ring-1 ring-slate-200">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
          <div>
            <p className="text-xs font-bold uppercase tracking-widest text-emerald-700">
              Restaurant GPP
            </p>

            <h1 className="mt-2 text-2xl font-extrabold text-slate-900 sm:text-3xl">
              Monthly Meal Attendance
            </h1>

            <p className="mt-2 text-sm text-slate-600">
              Review and update meal counts for an entire month.
              Each company shows only its active groups.
            </p>
          </div>

          <div className="flex flex-wrap gap-2">
            <Link
              href={`/dashboard/monthly-attendance?month=${prevMonthValue}`}
              className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-800 hover:bg-slate-50"
            >
              <ChevronLeft size={16} />
              Previous
            </Link>

            <div className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-800">
              <CalendarDays size={16} />
              {monthLabel}
            </div>

            <Link
              href={`/dashboard/monthly-attendance?month=${nextMonthValue}`}
              className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-800 hover:bg-slate-50"
            >
              Next
              <ChevronRight size={16} />
            </Link>

            <button
              type="button"
              onClick={goToToday}
              className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-emerald-300 bg-emerald-50 px-4 py-2 text-sm font-semibold text-emerald-800 hover:bg-emerald-100"
            >
              Go to Today
            </button>

            <a
              href={`/dashboard/monthly-attendance/export?month=${monthValue}`}
              className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-emerald-800 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-900"
            >
              <Download size={16} />
              Export Excel
            </a>
          </div>
        </div>
      </div>

      <div className="grid gap-4 md:grid-cols-3">
        <div className="rounded-2xl bg-white p-5 shadow-sm ring-1 ring-slate-200">
          <p className="text-sm text-slate-500">
            Recorded Rows
          </p>
          <p className="mt-2 text-3xl font-extrabold text-emerald-800">
            {recordedCount}
          </p>
        </div>

        <div className="rounded-2xl bg-white p-5 shadow-sm ring-1 ring-slate-200">
          <p className="text-sm text-slate-500">
            Needs Review
          </p>
          <p className="mt-2 text-3xl font-extrabold text-amber-700">
            {partialCount}
          </p>
        </div>

        <div className="rounded-2xl bg-white p-5 shadow-sm ring-1 ring-slate-200">
          <p className="text-sm text-slate-500">
            Missing Rows
          </p>
          <p className="mt-2 text-3xl font-extrabold text-rose-700">
            {missingCount}
          </p>
        </div>
      </div>

      <div className="rounded-2xl bg-white shadow-sm ring-1 ring-slate-200">
        <div className="border-b border-slate-200 px-5 py-4">
          <p className="text-sm text-slate-600">
            Super admins can edit past and current meals and enter tomorrow’s breakfast in advance.
            Changes are saved <strong>one meal row at a time</strong>.
          </p>
        </div>

        <div className="overflow-x-auto">
          <table className="min-w-[1100px] w-full border-collapse text-sm">
            <thead>
              <tr className="bg-emerald-900 text-white">
                <th
                  rowSpan={2}
                  className="min-w-[150px] border-r border-emerald-800 px-4 py-3 text-left sm:sticky sm:left-0 sm:z-20"
                >
                  Date
                </th>

                <th
                  rowSpan={2}
                  className="min-w-[100px] border-r border-emerald-800 px-4 py-3 text-left sm:sticky sm:left-[150px] sm:z-20"
                >
                  Meal
                </th>

                {companies.map((company) => (
                  <th
                    key={company.id}
                    colSpan={company.groups.length}
                    className="border-r border-emerald-800 px-4 py-3 text-center"
                  >
                    {company.name}
                  </th>
                ))}

                <th
                  rowSpan={2}
                  className="border-r border-emerald-800 px-4 py-3 text-center"
                >
                  Status
                </th>

                <th
                  rowSpan={2}
                  className="px-4 py-3 text-center"
                >
                  Action
                </th>
              </tr>

              <tr className="bg-emerald-800 text-emerald-50">
                {companies.map((company) =>
                  company.groups.map((group) => (
                    <th
                      key={`${company.id}-${group.id}`}
                      className="border-r border-emerald-700 px-2 py-2 text-center text-xs font-semibold"
                    >
                      {group.name}
                    </th>
                  ))
                )}
              </tr>
            </thead>

            <tbody className="bg-white">
              {rows.map((row) => (
                <RowForm
                  key={row.rowId}
                  row={row}
                  companies={companies}
                />
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
