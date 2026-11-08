
import { Suspense } from "react";
import Link from "next/link";
import { connection } from "next/server";

import {
  AlertTriangle,
  ArrowRight,
  CalendarDays,
  CheckCircle2,
  ClipboardCheck,
  Package,
  Receipt,
  UtensilsCrossed,
  Users,
} from "lucide-react";

import { createClient } from "@/lib/supabase/server";
import { requireSuperAdmin } from "@/lib/auth/require-super-admin";

// =====================================
// TYPES
// =====================================

type PageProps = {
  searchParams: Promise<{
    date?: string | string[];
  }>;
};

type AttendanceCheck = {
  company_id: string;
  company_name: string;
  meal: string;
  saved_rows: number;
  iraqi: number;
  pakistani: number;
};

type InventoryIssue = {
  food_item_id: string;
  name_ar: string;
  unit: string;
  ledger_balance: string;
  effective_balance: string;
  is_negative: boolean;
};

type DailyChecks = {
  date: string;

  attendance_rows: AttendanceCheck[];
  attendance_expected_groups: number;
  attendance_complete_groups: number;

  inventory_issues: InventoryIssue[];
  inventory_issue_count: number;
  negative_stock_count: number;

  purchase_count: number;
  consumption_count: number;
};

// =====================================
// DATE FUNCTIONS
// =====================================

function todayInBaghdad() {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: "Asia/Baghdad",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(new Date());

  const part = (name: string) =>
    parts.find((p) => p.type === name)?.value ?? "";

  return `${part("year")}-${part("month")}-${part("day")}`;
}

function validDate(date: string) {
  if (!/^\d{4}-\d{2}-\d{2}-?$/.test(date)) {
    return false;
  }

  // Require an exact YYYY-MM-DD date.
  if (date.length !== 10) {
    return false;
  }

  const value = new Date(`${date}T12:00:00Z`);

  return (
    !Number.isNaN(value.getTime()) &&
    value.toISOString().slice(0, 10) === date
  );
}

function mealLabel(meal: string) {
  switch (meal) {
    case "breakfast":
      return "Breakfast";
    case "lunch":
      return "Lunch";
    case "dinner":
      return "Dinner";
    default:
      return meal;
  }
}

function displayUnit(unit: string) {
  return unit === "l" ? "L" : unit;
}

function isDailyChecks(
  value: unknown
): value is DailyChecks {
  if (
    !value ||
    typeof value !== "object" ||
    Array.isArray(value)
  ) {
    return false;
  }

  const row = value as Record<string, unknown>;

  return (
    Array.isArray(row.attendance_rows) &&
    Array.isArray(row.inventory_issues) &&
    typeof row.attendance_expected_groups === "number" &&
    typeof row.attendance_complete_groups === "number" &&
    typeof row.inventory_issue_count === "number" &&
    typeof row.negative_stock_count === "number" &&
    typeof row.purchase_count === "number" &&
    typeof row.consumption_count === "number"
  );
}

// =====================================
// ATTENDANCE STATUS
// =====================================

function AttendanceStatus({
  savedRows,
}: {
  savedRows: number;
}) {
  if (savedRows === 2) {
    return (
      <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-800">
        <CheckCircle2 size={14} />
        Complete
      </span>
    );
  }

  if (savedRows === 1) {
    return (
      <span className="rounded-full bg-amber-50 px-3 py-1 text-xs font-semibold text-amber-800">
        Partial
      </span>
    );
  }

  return (
    <span className="rounded-full bg-red-50 px-3 py-1 text-xs font-semibold text-red-700">
      Missing
    </span>
  );
}

// =====================================
// SUMMARY CARD
// =====================================

function SummaryCard({
  label,
  value,
  note,
}: {
  label: string;
  value: string;
  note: string;
}) {
  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
      <p className="text-xs font-semibold text-slate-500">
        {label}
      </p>

      <p className="mt-3 text-2xl font-bold text-slate-900">
        {value}
      </p>

      <p className="mt-2 text-xs text-slate-500">
        {note}
      </p>
    </div>
  );
}

// =====================================
// DATA LOADER
// =====================================

async function OperationsContent({
  searchParams,
}: PageProps) {
  await connection();
  await requireSuperAdmin();

  const params = await searchParams;
  const today = todayInBaghdad();

  const selectedDate =
    typeof params.date === "string"
      ? params.date
      : today;

  if (
    !validDate(selectedDate) ||
    selectedDate > today
  ) {
    return (
      <div className="space-y-4 rounded-2xl border border-red-200 bg-white p-5">
        <h1 className="text-xl font-bold text-slate-900">
          Invalid Date
        </h1>

        <p className="text-sm text-red-700">
          Select a valid date that is not in the future.
        </p>

        <Link
          href="/dashboard/operations"
          className="text-sm font-semibold text-emerald-800"
        >
          Return to Today
        </Link>
      </div>
    );
  }

  const supabase = await createClient();

  const { data, error } = await supabase.rpc(
    "get_gpp_daily_checks",
    {
      p_day: selectedDate,
    }
  );

  if (error || !isDailyChecks(data)) {
    console.error(
      "Daily Operations Check:",
      error?.message
    );

    return (
      <div className="rounded-2xl border border-red-200 bg-red-50 p-5 text-sm text-red-700">
        Unable to load operational checks.
        Confirm the Step 15.3 SQL was executed.
      </div>
    );
  }

  const incomplete = data.attendance_rows.filter(
    (row) => row.saved_rows !== 2
  );

  const expected = data.attendance_expected_groups;
  const complete = data.attendance_complete_groups;

  return (
    <div className="space-y-6">
      {/* Heading */}
      <div>
        <p className="text-sm font-semibold text-emerald-700">
          Super Admin
        </p>

        <div className="mt-2 flex items-center gap-3">
          <div className="rounded-xl bg-emerald-50 p-3 text-emerald-800">
            <ClipboardCheck size={25} />
          </div>

          <div>
            <h1 className="text-2xl font-bold text-slate-900 sm:text-3xl">
              Daily Operations Check
            </h1>

            <p className="mt-1 text-sm text-slate-500">
              Review attendance completeness and
              inventory consistency.
            </p>
          </div>
        </div>
      </div>

      {/* Date selector */}
      <form
        action="/dashboard/operations"
        method="get"
        className="space-y-3 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:flex sm:items-end sm:gap-3 sm:space-y-0"
      >
        <div className="flex-1">
          <label className="mb-2 flex items-center gap-2 text-sm font-semibold text-slate-700">
            <CalendarDays size={17} />
            Operations Date
          </label>

          <input
            type="date"
            name="date"
            key={selectedDate}
            defaultValue={selectedDate}
            max={today}
            required
            className="w-full rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm"
          />
        </div>

        <button
          type="submit"
          className="w-full rounded-xl bg-emerald-800 px-5 py-3 text-sm font-semibold text-white hover:bg-emerald-900 sm:w-auto"
        >
          Run Checks
        </button>
      </form>

      {/* Summary */}
      <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
        <SummaryCard
          label="Attendance Complete"
          value={`${complete}/${expected}`}
          note="Company and meal combinations"
        />

        <SummaryCard
          label="Missing / Partial"
          value={String(incomplete.length)}
          note="Attendance entries needing review"
        />

        <SummaryCard
          label="Inventory Issues"
          value={String(data.inventory_issue_count)}
          note="Ledger discrepancies or negative stock"
        />

        <SummaryCard
          label="Valid Transactions"
          value={String(
            data.purchase_count + data.consumption_count
          )}
          note={`${data.purchase_count} purchases · ${data.consumption_count} consumption records`}
        />
      </div>

      {/* Attendance completeness */}
      <section className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="flex items-center gap-2">
              <Users
                size={21}
                className="text-emerald-700"
              />

              <h2 className="text-lg font-bold text-slate-900">
                Attendance Completeness
              </h2>
            </div>

            <p className="mt-1 text-xs text-slate-500">
              Every active company needs Iraqi and
              Pakistani counts for each meal.
            </p>
          </div>

          <Link
            href={`/dashboard/attendance?date=${selectedDate}`}
            className="inline-flex items-center gap-2 text-sm font-semibold text-emerald-800"
          >
            Open Attendance
            <ArrowRight size={16} />
          </Link>
        </div>

        {expected === 0 ? (
          <div className="rounded-2xl border border-amber-200 bg-amber-50 p-5 text-sm text-amber-800">
            No active companies found.
            Add or activate companies before checking attendance.
          </div>
        ) : incomplete.length === 0 ? (
          <div className="flex items-center gap-3 rounded-2xl border border-emerald-200 bg-emerald-50 p-5">
            <CheckCircle2
              size={23}
              className="shrink-0 text-emerald-700"
            />

            <div>
              <p className="font-bold text-emerald-900">
                All active companies have complete attendance.
              </p>

              <p className="mt-1 text-sm text-emerald-800">
                Both nationalities were recorded for
                all three meals.
              </p>
            </div>
          </div>
        ) : (
          <div className="flex items-start gap-3 rounded-2xl border border-amber-200 bg-amber-50 p-5">
            <AlertTriangle
              size={22}
              className="shrink-0 text-amber-800"
            />

            <p className="text-sm text-amber-900">
              {incomplete.length} company-meal
              combinations are missing one or both
              attendance counts.
            </p>
          </div>
        )}

        {expected > 0 && (
          <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white shadow-sm">
            <table className="w-full min-w-[660px] text-sm">
              <thead className="bg-slate-50 text-left text-xs text-slate-600">
                <tr>
                  <th className="px-4 py-4">Company</th>
                  <th className="px-4 py-4">Meal</th>
                  <th className="px-4 py-4 text-right">
                    Iraqi
                  </th>
                  <th className="px-4 py-4 text-right">
                    Pakistani
                  </th>
                  <th className="px-4 py-4">Status</th>
                  <th className="px-4 py-4">Action</th>
                </tr>
              </thead>

              <tbody className="divide-y divide-slate-100">
                {data.attendance_rows.map((row) => (
                  <tr
                    key={`${row.company_id}-${row.meal}`}
                  >
                    <td className="px-4 py-3 font-semibold text-slate-900">
                      {row.company_name}
                    </td>

                    <td className="px-4 py-3">
                      {mealLabel(row.meal)}
                    </td>

                    <td className="px-4 py-3 text-right">
                      {row.saved_rows === 0
                        ? "—"
                        : row.iraqi}
                    </td>

                    <td className="px-4 py-3 text-right">
                      {row.saved_rows === 0
                        ? "—"
                        : row.pakistani}
                    </td>

                    <td className="px-4 py-3">
                      <AttendanceStatus
                        savedRows={row.saved_rows}
                      />
                    </td>

                    <td className="px-4 py-3">
                      <Link
                        href={`/dashboard/attendance?date=${selectedDate}&meal=${row.meal}`}
                        className="font-semibold text-emerald-800 hover:underline"
                      >
                        {row.saved_rows === 2
                          ? "Review"
                          : "Enter"}
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* Inventory reconciliation */}
      <section className="space-y-4">
        <div className="flex items-center gap-2">
          <Package
            size={21}
            className="text-emerald-700"
          />

          <h2 className="text-lg font-bold text-slate-900">
            Inventory Reconciliation
          </h2>
        </div>

        <p className="text-xs text-slate-500">
          This check uses current balances from
          the entire transaction history,
          regardless of the selected date.
        </p>

        {data.inventory_issue_count === 0 ? (
          <div className="flex items-start gap-3 rounded-2xl border border-emerald-200 bg-emerald-50 p-5">
            <CheckCircle2
              size={23}
              className="shrink-0 text-emerald-700"
            />

            <p className="text-sm font-semibold text-emerald-900">
              Inventory ledger reconciles with
              active stock calculations.
              No negative balances were found.
            </p>
          </div>
        ) : (
          <div className="space-y-4">
            <div className="rounded-2xl border border-red-200 bg-red-50 p-5 text-sm text-red-800">
              <p className="font-bold">
                {data.inventory_issue_count} inventory
                issues need investigation.
              </p>

              <p className="mt-2">
                Negative stock items:{" "}
                {data.negative_stock_count}.
              </p>

              <p className="mt-2">
                Do not create arbitrary stock adjustments
                to force these figures to match.
                Investigate the transaction history first.
              </p>
            </div>

            <div className="space-y-3">
              {data.inventory_issues.map((item) => (
                <div
                  key={item.food_item_id}
                  className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm"
                >
                  <p
                    lang="ar"
                    dir="rtl"
                    className="font-bold text-slate-900"
                  >
                    {item.name_ar}
                  </p>

                  <div className="mt-3 grid grid-cols-2 gap-3">
                    <div className="rounded-xl bg-slate-50 p-3">
                      <p className="text-xs text-slate-500">
                        Full Ledger
                      </p>

                      <p className="mt-2 font-bold text-slate-900">
                        {item.ledger_balance}{" "}
                        {displayUnit(item.unit)}
                      </p>
                    </div>

                    <div className="rounded-xl bg-slate-50 p-3">
                      <p className="text-xs text-slate-500">
                        Effective Stock
                      </p>

                      <p className="mt-2 font-bold text-slate-900">
                        {item.effective_balance}{" "}
                        {displayUnit(item.unit)}
                      </p>
                    </div>
                  </div>

                  {item.is_negative && (
                    <p className="mt-3 text-sm font-semibold text-red-700">
                      Negative inventory detected.
                    </p>
                  )}
                </div>
              ))}
            </div>
          </div>
        )}

        <Link
          href="/dashboard/inventory"
          className="inline-flex items-center gap-2 text-sm font-semibold text-emerald-800"
        >
          Open Inventory
          <ArrowRight size={16} />
        </Link>
      </section>

      {/* Transaction overview */}
      <section className="space-y-4">
        <h2 className="text-lg font-bold text-slate-900">
          Saved Transaction Activity
        </h2>

        <div className="grid gap-3 sm:grid-cols-2">
          <Link
            href="/dashboard/purchases"
            className="flex items-center gap-3 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"
          >
            <Receipt
              size={25}
              className="text-emerald-700"
            />

            <div>
              <p className="text-xs text-slate-500">
                Purchase Bills
              </p>

              <p className="text-2xl font-bold text-slate-900">
                {data.purchase_count}
              </p>
            </div>
          </Link>

          <Link
            href="/dashboard/consumption"
            className="flex items-center gap-3 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"
          >
            <UtensilsCrossed
              size={25}
              className="text-emerald-700"
            />

            <div>
              <p className="text-xs text-slate-500">
                Food Consumption Records
              </p>

              <p className="text-2xl font-bold text-slate-900">
                {data.consumption_count}
              </p>
            </div>
          </Link>
        </div>

        <p className="text-xs text-slate-500">
          These counts show valid, non-voided
          transactions for the selected date.
          A zero count does not necessarily mean
          records are missing.
        </p>
      </section>
    </div>
  );
}

// =====================================
// SUSPENSE PLACEHOLDER
// =====================================

function Loading() {
  return (
    <div className="space-y-5">
      <div className="h-10 w-64 animate-pulse rounded-xl bg-slate-200" />
      <div className="h-28 animate-pulse rounded-2xl bg-slate-100" />
      <div className="h-64 animate-pulse rounded-2xl bg-slate-100" />
    </div>
  );
}

export default function OperationsPage({
  searchParams,
}: PageProps) {
  return (
    <Suspense fallback={<Loading />}>
      <OperationsContent searchParams={searchParams} />
    </Suspense>
  );
}
