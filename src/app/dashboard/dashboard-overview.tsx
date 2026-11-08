
import Link from "next/link";

import {
  AlertTriangle,
  ArrowRight,
  Building2,
  CalendarDays,
  ChefHat,
  Moon,
  Package,
  PackageX,
  Receipt,
  ShoppingCart,
  Sun,
  Sunrise,
  UsersRound,
  Wallet,
  type LucideIcon,
} from "lucide-react";

import type { ReportsData } from "./reports/reports-dashboard";

export type DashboardStockItem = {
  food_item_id: string;
  name_ar: string;
  stock_unit: string;
  remaining: string;
  low_stock_threshold: string;
  is_active: boolean;
  is_low_stock: boolean;
};

type Props = {
  today: string;
  todayReport: ReportsData;
  weeklyReport: ReportsData;
  inventory: DashboardStockItem[];
  activeCompanies: number;
};

// Format database amounts without rounding them
// through JavaScript floating-point calculations.
function formatNumber(
  value: string | number,
  minimumDecimals = 0
) {
  const text = String(value);

  if (!/^-?\d+(?:\.\d+)?$/.test(text)) {
    return text;
  }

  const negative = text.startsWith("-");
  const unsigned = negative ? text.slice(1) : text;

  const [whole, fraction = ""] = unsigned.split(".");

  const formattedWhole =
    BigInt(whole).toLocaleString("en-US");

  const decimals = fraction
    .replace(/0+$/, "")
    .padEnd(minimumDecimals, "0");

  return `${negative ? "-" : ""}${formattedWhole}${decimals ? `.${decimals}` : ""
    }`;
}

function displayUnit(unit: string) {
  return unit === "l" ? "L" : unit;
}

function formatFullDate(date: string) {
  return new Date(`${date}T12:00:00Z`)
    .toLocaleDateString("en-US", {
      weekday: "long",
      year: "numeric",
      month: "long",
      day: "numeric",
      timeZone: "Asia/Baghdad",
    });
}

function formatShortDate(date: string) {
  return new Date(`${date}T12:00:00Z`)
    .toLocaleDateString("en-US", {
      day: "2-digit",
      month: "short",
      timeZone: "UTC",
    });
}

// ==========================================
// REUSABLE DASHBOARD METRIC
// ==========================================

function MetricTile({
  label,
  value,
  description,
  href,
  icon: Icon,
}: {
  label: string;
  value: string;
  description: string;
  href: string;
  icon: LucideIcon;
}) {
  return (
    <Link
      href={href}
      className="group min-w-0 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm transition hover:border-emerald-300 hover:shadow-md sm:p-5"
    >
      <div className="flex items-center justify-between gap-2">
        <p className="text-xs font-semibold text-slate-500">
          {label}
        </p>

        <div className="rounded-xl bg-emerald-50 p-2.5 text-emerald-800">
          <Icon size={19} />
        </div>
      </div>

      <p className="mt-3 break-words text-2xl font-bold text-slate-900 sm:text-3xl">
        {value}
      </p>

      <div className="mt-3 flex items-center justify-between gap-2">
        <p className="text-xs text-slate-500">
          {description}
        </p>

        <ArrowRight
          size={16}
          className="shrink-0 text-slate-400 transition group-hover:translate-x-1 group-hover:text-emerald-700"
        />
      </div>
    </Link>
  );
}

// ==========================================
// SEVEN-DAY ATTENDANCE CHART
// ==========================================

function AttendanceChart({
  daily,
}: {
  daily: ReportsData["daily"];
}) {
  const maximum = Math.max(
    1,
    ...daily.map((day) => day.total)
  );

  const totalVisits = daily.reduce(
    (sum, day) => sum + day.total,
    0
  );

  return (
    <section className="space-y-5 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-lg font-bold text-slate-900">
            Seven-Day Attendance
          </h2>

          <p className="mt-1 text-xs text-slate-500">
            Saved meal visits over the last seven days
          </p>
        </div>

        <div className="text-right">
          <p className="text-xs text-slate-500">
            Total Visits
          </p>

          <p className="text-xl font-bold text-emerald-900">
            {formatNumber(totalVisits)}
          </p>
        </div>
      </div>

      <div className="flex flex-wrap gap-4 text-xs text-slate-600">
        {[
          ["Breakfast", "bg-emerald-800"],
          ["Lunch", "bg-emerald-400"],
          ["Dinner", "bg-amber-400"],
        ].map(([label, color]) => (
          <div
            key={label}
            className="flex items-center gap-2"
          >
            <span
              className={`h-3 w-3 rounded ${color}`}
            />
            {label}
          </div>
        ))}
      </div>

      <div className="space-y-4">
        {daily.map((day) => {
          const total = day.total;
          const hasRecords = day.entry_count > 0;

          const barWidth =
            total > 0
              ? (total / maximum) * 100
              : 0;

          return (
            <div
              key={day.date}
              className="grid grid-cols-[57px_minmax(0,1fr)_47px] items-center gap-3"
            >
              <span className="text-xs font-medium text-slate-500">
                {formatShortDate(day.date)}
              </span>

              <div className="h-6 overflow-hidden rounded-lg bg-slate-100">
                <div
                  className="flex h-full"
                  style={{
                    width: `${barWidth}%`,
                  }}
                >
                  <div
                    className="bg-emerald-800"
                    style={{
                      width: `${total > 0
                          ? (day.breakfast / total) * 100
                          : 0
                        }%`,
                    }}
                  />

                  <div
                    className="bg-emerald-400"
                    style={{
                      width: `${total > 0
                          ? (day.lunch / total) * 100
                          : 0
                        }%`,
                    }}
                  />

                  <div
                    className="bg-amber-400"
                    style={{
                      width: `${total > 0
                          ? (day.dinner / total) * 100
                          : 0
                        }%`,
                    }}
                  />
                </div>
              </div>

              <span className="text-right text-xs font-bold text-slate-700">
                {hasRecords
                  ? formatNumber(total)
                  : "—"}
              </span>
            </div>
          );
        })}
      </div>

      <p className="text-xs text-slate-400">
        A dash means no attendance records were saved
        for that date. A recorded zero means zero
        visits in the available records.
      </p>

      <Link
        href="/dashboard/reports"
        className="inline-flex items-center gap-2 text-sm font-semibold text-emerald-800 hover:underline"
      >
        Open Detailed Reports
        <ArrowRight size={16} />
      </Link>
    </section>
  );
}

// ==========================================
// MAIN DASHBOARD
// ==========================================

export default function DashboardOverview({
  today,
  todayReport,
  weeklyReport,
  inventory,
  activeCompanies,
}: Props) {
  const todaySummary = todayReport.summary;
  const weeklySummary = weeklyReport.summary;

  const todayRow = todayReport.daily.find(
    (row) => row.date === today
  );

  const attendanceSaved =
    (todayRow?.entry_count ?? 0) > 0;

  const meals = [
    {
      label: "Breakfast",
      value: todayRow?.breakfast ?? 0,
      icon: Sunrise,
    },
    {
      label: "Lunch",
      value: todayRow?.lunch ?? 0,
      icon: Sun,
    },
    {
      label: "Dinner",
      value: todayRow?.dinner ?? 0,
      icon: Moon,
    },
  ];

  const activeItems = inventory.filter(
    (item) => item.is_active
  );

  const outOfStock = activeItems.filter(
    (item) => Number(item.remaining) <= 0
  );

  const lowStock = activeItems.filter(
    (item) =>
      Number(item.remaining) > 0 &&
      item.is_low_stock
  );

  const stockAlerts = [
    ...outOfStock,
    ...lowStock,
  ];

  const stockAlertCount = stockAlerts.length;

  const companyAttendance = [
    ...todayReport.companies,
  ]
    .sort((a, b) => b.total - a.total)
    .slice(0, 6);

  const consumptionToday =
    todayReport.consumption.slice(0, 6);

  const todaysReportLink =
    `/dashboard/reports?from=${today}&to=${today}`;

  return (
    <div className="space-y-6">
      {/* Dashboard header */}
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="text-sm font-semibold text-emerald-700">
            Restaurant GPP
          </p>

          <h1 className="mt-1 text-2xl font-bold text-slate-900 sm:text-3xl">
            Dashboard Overview
          </h1>

          <div className="mt-2 flex items-center gap-2 text-sm text-slate-500">
            <CalendarDays size={16} />
            {formatFullDate(today)}
          </div>
        </div>

        <Link
          href={todaysReportLink}
          className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm font-semibold text-slate-700 shadow-sm hover:border-emerald-300"
        >
          View Today&apos;s Report
          <ArrowRight size={16} />
        </Link>
      </div>

      {/* Daily Food Consumption shortcut */}
      <Link
        href="/dashboard/consumption"
        className="inline-flex items-center gap-2 rounded-xl bg-emerald-800 px-5 py-3 text-sm font-semibold text-white hover:bg-emerald-900"
      >
        <ChefHat size={19} />
        Record Daily Food Consumption
      </Link>

      {/* Main KPIs */}
      <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
        <MetricTile
          label="Today's Meal Visits"
          value={formatNumber(
            todaySummary.total_visits
          )}
          description={
            attendanceSaved
              ? "Recorded meal visits"
              : "No attendance saved yet"
          }
          href="/dashboard/attendance"
          icon={UsersRound}
        />

        <MetricTile
          label="Today's Purchases"
          value={`${formatNumber(
            todaySummary.total_iqd_equivalent
          )} IQD`}
          description="Purchase spending in IQD equivalent"
          href="/dashboard/purchases"
          icon={Wallet}
        />

        <MetricTile
          label="Active Companies"
          value={formatNumber(activeCompanies)}
          description="Companies currently active"
          href="/dashboard/companies"
          icon={Building2}
        />

        <MetricTile
          label="Inventory Alerts"
          value={formatNumber(stockAlertCount)}
          description={`${outOfStock.length} out · ${lowStock.length} low`}
          href="/dashboard/inventory"
          icon={AlertTriangle}
        />
      </div>

      {/* Today's meal attendance */}
      <section className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-lg font-bold text-slate-900">
              Today&apos;s Meal Attendance
            </h2>

            <p className="mt-1 text-xs text-slate-500">
              Based on saved attendance records
            </p>
          </div>

          <Link
            href={`/dashboard/attendance?date=${today}&meal=breakfast`}
            className="inline-flex items-center gap-1 text-sm font-semibold text-emerald-800 hover:underline"
          >
            Enter Attendance
            <ArrowRight size={16} />
          </Link>
        </div>

        {!attendanceSaved && (
          <div className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-sm text-amber-800">
            No attendance has been recorded for today.
            The displayed zeros are not confirmed
            attendance counts.
          </div>
        )}

        <div className="grid grid-cols-3 gap-3">
          {meals.map((meal) => {
            const Icon = meal.icon;

            return (
              <div
                key={meal.label}
                className="min-w-0 rounded-2xl border border-slate-200 bg-white p-3 shadow-sm sm:p-5"
              >
                <div className="flex items-center gap-2 text-emerald-700">
                  <Icon size={18} />
                  <span className="text-xs font-semibold text-slate-600">
                    {meal.label}
                  </span>
                </div>

                <p className="mt-3 text-2xl font-bold text-slate-900 sm:text-3xl">
                  {formatNumber(meal.value)}
                </p>

                <p className="mt-1 text-xs text-slate-400">
                  Meal visits
                </p>
              </div>
            );
          })}
        </div>
      </section>

      {/* Nationality and financial breakdown */}
      <div className="grid gap-5 lg:grid-cols-2">
        <section className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="flex items-center gap-2">
            <UsersRound
              size={21}
              className="text-emerald-700"
            />

            <h2 className="font-bold text-slate-900">
              Nationality Breakdown
            </h2>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="rounded-xl bg-slate-50 p-4">
              <p className="text-xs text-slate-500">
                Iraqi Visits
              </p>

              <p className="mt-2 text-2xl font-bold text-slate-900">
                {formatNumber(
                  todaySummary.iraqi_visits
                )}
              </p>
            </div>

            <div className="rounded-xl bg-slate-50 p-4">
              <p className="text-xs text-slate-500">
                Pakistani Visits
              </p>

              <p className="mt-2 text-2xl font-bold text-slate-900">
                {formatNumber(
                  todaySummary.pakistani_visits
                )}
              </p>
            </div>
          </div>

          <p className="text-xs text-slate-500">
            These are meal visits, not unique people.
            One person attending three meals
            is counted three times.
          </p>
        </section>

        <section className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="flex items-center gap-2">
            <ShoppingCart
              size={21}
              className="text-emerald-700"
            />

            <h2 className="font-bold text-slate-900">
              Today&apos;s Purchase Spending
            </h2>
          </div>

          <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-sm text-slate-500">
                IQD Bills
              </span>

              <span className="font-bold text-slate-900">
                {formatNumber(
                  todaySummary.purchases_iqd
                )}{" "}
                IQD
              </span>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-sm text-slate-500">
                USD Bills
              </span>

              <span className="font-bold text-slate-900">
                ${formatNumber(
                  todaySummary.purchases_usd,
                  2
                )}
              </span>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-sm text-slate-500">
                Number of Bills
              </span>

              <span className="font-bold text-slate-900">
                {formatNumber(
                  todaySummary.bill_count
                )}
              </span>
            </div>

            <div className="border-t border-slate-100 pt-3">
              <p className="text-xs text-slate-500">
                Total IQD Equivalent
              </p>

              <p className="mt-1 break-words text-xl font-bold text-emerald-900">
                {formatNumber(
                  todaySummary.total_iqd_equivalent
                )}{" "}
                IQD
              </p>
            </div>
          </div>

          <p className="text-xs text-slate-500">
            Uses the saved exchange rate from
            each USD bill. Purchases are not
            the same as consumed food costs.
          </p>
        </section>
      </div>

      {/* Weekly trend and stock alerts */}
      <div className="grid items-start gap-5 xl:grid-cols-[minmax(0,1.5fr)_minmax(280px,1fr)]">
        <AttendanceChart
          daily={weeklyReport.daily}
        />

        <section className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="flex items-center justify-between gap-3">
            <div>
              <h2 className="font-bold text-slate-900">
                Inventory Alerts
              </h2>

              <p className="mt-1 text-xs text-slate-500">
                Current stock balances
              </p>
            </div>

            <PackageX
              size={22}
              className="text-red-600"
            />
          </div>

          {inventory.length === 0 ? (
            <p className="rounded-xl bg-slate-50 p-4 text-sm text-slate-500">
              No food items registered yet.
            </p>
          ) : stockAlerts.length === 0 ? (
            <p className="rounded-xl bg-emerald-50 p-4 text-sm text-emerald-800">
              No active food items are currently
              below their stock thresholds.
            </p>
          ) : (
            <div className="space-y-3">
              {stockAlerts.slice(0, 6).map((item) => {
                const isOut =
                  Number(item.remaining) <= 0;

                return (
                  <div
                    key={item.food_item_id}
                    className="flex items-center justify-between gap-3 rounded-xl bg-slate-50 p-3"
                  >
                    <div className="min-w-0">
                      <p
                        lang="ar"
                        dir="rtl"
                        className="font-bold text-slate-900"
                      >
                        {item.name_ar}
                      </p>

                      <p className={`mt-1 text-xs font-semibold ${isOut
                          ? "text-red-700"
                          : "text-amber-700"
                        }`}>
                        {isOut
                          ? "Out of Stock"
                          : "Low Stock"}
                      </p>
                    </div>

                    <div className="shrink-0 text-right">
                      <p className="font-bold text-slate-800">
                        {formatNumber(
                          item.remaining
                        )}{" "}
                        {displayUnit(
                          item.stock_unit
                        )}
                      </p>

                      <p className="mt-1 text-xs text-slate-500">
                        Alert:{" "}
                        {formatNumber(
                          item.low_stock_threshold
                        )}
                      </p>
                    </div>
                  </div>
                );
              })}

              {stockAlerts.length > 6 && (
                <p className="text-xs text-slate-500">
                  +{stockAlerts.length - 6} more
                  items need attention.
                </p>
              )}
            </div>
          )}

          <Link
            href="/dashboard/inventory"
            className="inline-flex items-center gap-2 text-sm font-semibold text-emerald-800 hover:underline"
          >
            Open Inventory
            <ArrowRight size={16} />
          </Link>
        </section>
      </div>

      {/* Company attendance and today's usage */}
      <div className="grid items-start gap-5 lg:grid-cols-2">
        <section className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="flex items-center gap-2">
            <Building2
              size={21}
              className="text-emerald-700"
            />

            <h2 className="font-bold text-slate-900">
              Today&apos;s Company Attendance
            </h2>
          </div>

          {companyAttendance.length === 0 ? (
            <p className="rounded-xl bg-slate-50 p-4 text-sm text-slate-500">
              No company attendance has been
              recorded today.
            </p>
          ) : (
            <div className="divide-y divide-slate-100">
              {companyAttendance.map((company) => (
                <div
                  key={company.company_id}
                  className="flex items-center justify-between gap-3 py-3"
                >
                  <div className="min-w-0">
                    <p className="break-words text-sm font-semibold text-slate-900">
                      {company.name}
                    </p>

                    <p className="mt-1 text-xs text-slate-500">
                      Iraqi:{" "}
                      {formatNumber(company.iraqi)}
                      {" · "}
                      Pakistani:{" "}
                      {formatNumber(company.pakistani)}
                    </p>
                  </div>

                  <p className="shrink-0 text-lg font-bold text-emerald-900">
                    {formatNumber(company.total)}
                  </p>
                </div>
              ))}
            </div>
          )}

          <Link
            href="/dashboard/attendance"
            className="inline-flex items-center gap-2 text-sm font-semibold text-emerald-800 hover:underline"
          >
            Open Attendance
            <ArrowRight size={16} />
          </Link>
        </section>

        <section className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <ChefHat
                size={21}
                className="text-emerald-700"
              />

              <h2 className="font-bold text-slate-900">
                Today&apos;s Food Consumption
              </h2>
            </div>

            <span className="text-xs font-semibold text-slate-500">
              {formatNumber(
                todaySummary.consumption_count
              )}{" "}
              records
            </span>
          </div>

          {consumptionToday.length === 0 ? (
            <p className="rounded-xl bg-slate-50 p-4 text-sm text-slate-500">
              No food consumption has been
              recorded today.
            </p>
          ) : (
            <div className="divide-y divide-slate-100">
              {consumptionToday.map((item) => (
                <div
                  key={item.food_item_id}
                  className="flex items-center justify-between gap-3 py-3"
                >
                  <p
                    lang="ar"
                    dir="rtl"
                    className="font-semibold text-slate-900"
                  >
                    {item.name_ar}
                  </p>

                  <p className="shrink-0 text-sm font-bold text-amber-800">
                    {formatNumber(
                      item.quantity
                    )}{" "}
                    {displayUnit(item.unit)}
                  </p>
                </div>
              ))}
            </div>
          )}

          <Link
            href="/dashboard/consumption"
            className="inline-flex items-center gap-2 text-sm font-semibold text-emerald-800 hover:underline"
          >
            Open Consumption
            <ArrowRight size={16} />
          </Link>
        </section>
      </div>

      {/* Weekly overview */}
      <section className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
        <div className="flex items-center gap-2">
          <Receipt
            size={21}
            className="text-emerald-700"
          />

          <h2 className="font-bold text-slate-900">
            Last Seven Days at a Glance
          </h2>
        </div>

        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
          <div className="rounded-xl bg-slate-50 p-4">
            <p className="text-xs text-slate-500">
              Meal Visits
            </p>

            <p className="mt-2 text-xl font-bold text-slate-900">
              {formatNumber(
                weeklySummary.total_visits
              )}
            </p>
          </div>

          <div className="rounded-xl bg-slate-50 p-4">
            <p className="text-xs text-slate-500">
              Purchase Bills
            </p>

            <p className="mt-2 text-xl font-bold text-slate-900">
              {formatNumber(
                weeklySummary.bill_count
              )}
            </p>
          </div>

          <div className="col-span-2 rounded-xl bg-slate-50 p-4 sm:col-span-1">
            <p className="text-xs text-slate-500">
              Purchase Spending
            </p>

            <p className="mt-2 break-words text-xl font-bold text-slate-900">
              {formatNumber(
                weeklySummary.total_iqd_equivalent
              )}{" "}
              IQD
            </p>
          </div>
        </div>

        <div className="flex flex-wrap gap-3">
          <Link
            href="/dashboard/reports"
            className="inline-flex items-center gap-2 rounded-xl bg-emerald-800 px-4 py-3 text-sm font-semibold text-white hover:bg-emerald-900"
          >
            <CalendarDays size={17} />
            Detailed Reports
          </Link>

          <Link
            href="/dashboard/purchases"
            className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm font-semibold text-slate-700 hover:bg-slate-50"
          >
            <Package size={17} />
            New Purchase
          </Link>
        </div>
      </section>
    </div>
  );
}
