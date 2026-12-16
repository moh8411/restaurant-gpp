import { TableFocus } from "@/components/focus-table";
import Link from "next/link";
import type { Meal } from "../monthly-attendance/attendance-rules";
import { CalendarDays } from "lucide-react";

import { PageHeading, SummaryStrip } from "@/components/page-heading";
import { shiftCalendarDay } from "@/lib/calendar-date";
import { displayUnit, formatDecimal as formatNumeric } from "@/lib/format-numbers";

import styles from "./reports.module.css";

export type ReportsData = {
  summary: {
    total_visits: number;
    iraqi_visits: number;
    pakistani_visits: number;
    bill_count: number;
    consumption_count: number;
    purchases_iqd: string;
    purchases_usd: string;
    usd_converted_iqd: string;
    total_iqd_equivalent: string;
  };
  daily: {
    date: string;
    breakfast: number;
    lunch: number;
    dinner: number;
    total: number;
    entry_count: number;
    recorded_meals: Meal[];
    spent_iqd: string;
    spent_usd: string;
    spent_iqd_equivalent: string;
  }[];
  companies: {
    company_id: string;
    byMeal: Record<Meal, number | null>;
    name: string;
    iraqi: number;
    pakistani: number;
    total: number;
  }[];
  consumption: {
    food_item_id: string;
    name_ar: string;
    unit: string;
    quantity: string;
  }[];
  food_purchases: {
    food_item_id: string;
    name_ar: string;
    unit: string;
    quantity: string;
    spent_iqd: string;
    spent_usd: string;
    iqd_equivalent: string;
  }[];
};

export type ReportInventoryItem = {
  id: string;
  name_ar: string;
  unit: string;
  remaining: string;
  is_active: boolean;
  is_low_stock: boolean;
};

type Props = {
  data: ReportsData;
  from: string;
  to: string;
  today: string;
  inventory: ReportInventoryItem[];
};

const dateFormat = new Intl.DateTimeFormat("en-GB", {
  day: "2-digit",
  month: "short",
  timeZone: "UTC",
});

function ReportFilters({ from, to, today }: Pick<Props, "from" | "to" | "today">) {
  const presets = [
    { label: "Today", from: today },
    { label: "Last 7 Days", from: shiftCalendarDay(today, -6) },
    { label: "Last 30 Days", from: shiftCalendarDay(today, -29) },
  ];

  return (
    <section className={`work-panel ${styles.filters}`} aria-labelledby="report-date-range">
      <div className={styles.filterOptions}>
        <h2 id="report-date-range" className={styles.title}>
          <CalendarDays size={19} aria-hidden="true" /> Report Date Range
        </h2>
        <nav aria-label="Date presets" className={styles.presets}>
          {presets.map((preset) => (
            <Link
              key={preset.label}
              className="work-button"
              href={`/dashboard/reports?from=${preset.from}&to=${today}`}
              aria-current={from === preset.from && to === today ? "true" : undefined}
            >
              {preset.label}
            </Link>
          ))}
        </nav>
      </div>

      <form action="/dashboard/reports" method="get" className={styles.dateForm}>
        <div>
          <label htmlFor="report-from">From Date</label>
          <input
            key={from}
            id="report-from"
            type="date"
            name="from"
            defaultValue={from}
            max={today}
            required
          />
        </div>
        <div>
          <label htmlFor="report-to">To Date</label>
          <input key={to} id="report-to" type="date" name="to" defaultValue={to} max={today} required />
        </div>
        <button type="submit" className="work-button work-primary">
          Generate Report
        </button>
        <p className={styles.note}>Select up to 366 calendar days.</p>
      </form>
    </section>
  );
}

const meals = [
  { label: "Breakfast", key: "breakfast" },
  { label: "Lunch", key: "lunch" },
  { label: "Dinner", key: "dinner" },
] as const;

function AttendanceTrend({ daily }: { daily: ReportsData["daily"] }) {
  const recent = daily.slice(-14);
  const maximum = Math.max(1, ...recent.map((day) => day.total));

  return (
    <section className={`work-panel ${styles.trend}`} aria-labelledby="attendance-trend">
      <h3 id="attendance-trend" className={styles.subtitle}>
        Meal Attendance Trend
      </h3>
      <p className={styles.note}>Last 14 days of the selected period</p>
      {recent.length ? (
        <>
          <ul className={styles.legend} role="list" aria-label="Meal legend">
            {meals.map(({ key, label }) => (
              <li key={key}>
                <span data-meal={key} aria-hidden="true" />
                {label}
              </li>
            ))}
          </ul>
          <ul className={styles.trendRows} role="list">
            {recent.map((day) => (
              <li key={day.date}>
                <time dateTime={day.date}>{dateFormat.format(new Date(`${day.date}T12:00:00Z`))}</time>
                <div className={styles.track} aria-hidden="true">
                  <div className={styles.bar} style={{ width: `${(day.total / maximum) * 100}%` }}>
                    {meals.map(({ key }) => (
                      <span
                        key={key}
                        data-meal={key}
                        style={{ width: `${day.total ? (day[key] / day.total) * 100 : 0}%` }}
                      />
                    ))}
                  </div>
                </div>
                <span className={styles.trendValue} aria-hidden="true">
                  {day.entry_count > 0 ? formatNumeric(day.total) : "—"}
                </span>
                <span className="sr-only">
                  {day.entry_count > 0
                    ? `${formatNumeric(day.total)} visits. ${meals
                        .map(
                          ({ label, key }) =>
                            `${label} ${day.recorded_meals.includes(key) ? day[key] : "not recorded"}`,
                        )
                        .join(", ")}.`
                    : "No attendance recorded."}
                </span>
              </li>
            ))}
          </ul>
          <p className={styles.note}>A dash marks a day without an attendance record.</p>
        </>
      ) : (
        <p className={styles.note}>No daily attendance to chart for this period.</p>
      )}
    </section>
  );
}

type TableRow = {
  key: string;
  label: string;
  lang?: "ar";
  values: (number | string)[];
};

function ReportTable({
  heading,
  firstColumn,
  columns,
  rows,
  empty,
  layout,
}: {
  heading: string;
  firstColumn: string;
  columns: string[];
  rows: TableRow[];
  empty: string;
  layout?: "daily" | "purchases";
}) {
  if (!rows.length) {
    return <p className={`work-panel ${styles.empty}`}>{empty}</p>;
  }

  const tableLayout = layout === "daily" ? styles.daily : layout === "purchases" ? styles.purchaseTable : "";

  return (
    <div data-focus-area="" className="report-focus">
      <header>
        <span>
          {firstColumn} · {rows.length} {rows.length === 1 ? "row" : "rows"}
        </span>
        <TableFocus />
      </header>
      <div
        className={`work-panel table-scroll ${styles.table} ${tableLayout}`}
        tabIndex={layout === "daily" ? 0 : undefined}
        role={layout === "daily" ? "region" : undefined}
        aria-labelledby={layout === "daily" ? heading : undefined}
      >
        <table aria-labelledby={heading} role="table">
          <thead role="rowgroup">
            <tr role="row">
              <th scope="col" role="columnheader">
                {firstColumn}
              </th>
              {columns.map((column) => (
                <th scope="col" role="columnheader" key={column}>
                  {column}
                </th>
              ))}
            </tr>
          </thead>
          <tbody role="rowgroup">
            {rows.map((row) => (
              <tr key={row.key} role="row">
                <th scope="row" role="rowheader">
                  <bdi lang={row.lang} dir={row.lang ? "rtl" : "auto"}>
                    {row.label}
                  </bdi>
                </th>
                {row.values.map((value, index) => (
                  <td key={columns[index]} role="cell">
                    {layout === "purchases" && (
                      <span aria-hidden="true" className={styles.cellLabel}>
                        {columns[index]}
                      </span>
                    )}
                    {value}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

export default function ReportsDashboard({ data, from, to, today, inventory }: Props) {
  const { summary } = data;
  const activeInventory = inventory.filter((item) => item.is_active);

  return (
    <div className={styles.page}>
      <PageHeading
        title="Reports & Analytics"
        description="Attendance, purchasing, and ingredient usage."
        actions={
          <Link
            href={"/dashboard/reports/companies?month=" + to.slice(0, 7)}
            className="work-button work-primary"
          >
            Company reports
          </Link>
        }
      />
      <ReportFilters from={from} to={to} today={today} />

      <nav aria-label="Page sections" className={styles.sections}>
        <a href="#report-attendance">Attendance</a>
        <a href="#report-purchases">Purchases</a>
        <a href="#report-consumption">Consumption</a>
        <a href="#report-inventory">Inventory</a>
        <a href="#report-daily">Daily ledger</a>
      </nav>

      <section id="report-attendance" className={styles.reportSection} aria-labelledby="attendance-overview">
        <h2 id="attendance-overview" className={styles.title}>
          Attendance Overview
        </h2>
        <SummaryStrip
          items={[
            { label: "Total Meal Visits", value: formatNumeric(summary.total_visits) },
            { label: "Iraqi Visits", value: formatNumeric(summary.iraqi_visits) },
            { label: "Pakistani Visits", value: formatNumeric(summary.pakistani_visits) },
          ]}
        />

        <div className={styles.attendanceDetail}>
          <AttendanceTrend daily={data.daily} />
          <section className={styles.detail} aria-labelledby="company-attendance">
            <h3 id="company-attendance" className={styles.subtitle}>
              Attendance by Company
            </h3>
            <ReportTable
              heading="company-attendance"
              firstColumn="Company"
              columns={["Iraqi", "Pakistani", "Total"]}
              empty="No company attendance recorded for this period."
              rows={data.companies.map((company) => ({
                key: company.company_id,
                label: company.name,
                values: [
                  formatNumeric(company.iraqi),
                  formatNumeric(company.pakistani),
                  formatNumeric(company.total),
                ],
              }))}
            />
          </section>
        </div>
      </section>

      <section id="report-purchases" className={styles.reportSection} aria-labelledby="purchase-spending">
        <h2 id="purchase-spending" className={styles.title}>
          Purchase Spending
        </h2>
        <div className={`work-panel ${styles.spending}`}>
          <dl className={styles.spendingTotal}>
            <dt>Total IQD Equivalent</dt>
            <dd>
              {formatNumeric(summary.total_iqd_equivalent)} <span>IQD</span>
            </dd>
          </dl>
          <dl className={styles.spendingBreakdown}>
            <div>
              <dt>Purchase Bills</dt>
              <dd>{formatNumeric(summary.bill_count)}</dd>
            </div>
            <div>
              <dt>Purchases in IQD</dt>
              <dd>{formatNumeric(summary.purchases_iqd)} IQD</dd>
            </div>
            <div>
              <dt>Purchases in USD</dt>
              <dd>${formatNumeric(summary.purchases_usd, 2)}</dd>
            </div>
            <div>
              <dt>USD Converted to IQD</dt>
              <dd>
                {summary.usd_converted_iqd == null ? "—" : formatNumeric(summary.usd_converted_iqd) + " IQD"}
              </dd>
            </div>
          </dl>
        </div>
        <p className={styles.note}>Purchase spending uses the exchange rate recorded on each USD bill.</p>

        <section className={styles.detail} aria-labelledby="purchases-by-item">
          <h3 id="purchases-by-item" className={styles.subtitle}>
            Food Purchases by Item
          </h3>
          <ReportTable
            heading="purchases-by-item"
            firstColumn="Food Item"
            columns={["Purchased", "IQD", "USD", "IQD Equivalent"]}
            layout="purchases"
            empty="No purchase items recorded for this period."
            rows={data.food_purchases.map((item) => ({
              key: item.food_item_id,
              label: item.name_ar,
              lang: "ar",
              values: [
                `${formatNumeric(item.quantity)} ${displayUnit(item.unit)}`,
                formatNumeric(item.spent_iqd),
                formatNumeric(item.spent_usd, 2),
                formatNumeric(item.iqd_equivalent),
              ],
            }))}
          />
        </section>
      </section>

      <section id="report-consumption" className={styles.reportSection} aria-labelledby="food-consumption">
        <div className={styles.sectionHeading}>
          <h2 id="food-consumption" className={styles.title}>
            Food Consumption
          </h2>
          <p className={styles.note}>{formatNumeric(summary.consumption_count)} cooking records</p>
        </div>
        {data.consumption.length ? (
          <ul className={`work-panel ${styles.itemList}`} role="list">
            {data.consumption.map((item) => (
              <li key={item.food_item_id}>
                <bdi lang="ar" dir="rtl">
                  {item.name_ar}
                </bdi>
                <strong>
                  {formatNumeric(item.quantity)} {displayUnit(item.unit)}
                </strong>
              </li>
            ))}
          </ul>
        ) : (
          <p className={`work-panel ${styles.empty}`}>No food consumption records for this period.</p>
        )}
      </section>

      <section id="report-inventory" className={styles.reportSection} aria-labelledby="inventory-overview">
        <div className={styles.sectionHeading}>
          <h2 id="inventory-overview" className={styles.title}>
            Current Inventory Overview
          </h2>
          <p className={styles.note}>
            Live stock balances across all transactions, independent of the selected dates.
          </p>
        </div>
        <SummaryStrip
          items={[
            { label: "Active Items", value: activeInventory.length },
            {
              label: "Low Stock",
              value: activeInventory.filter((item) => item.is_low_stock && Number(item.remaining) > 0).length,
            },
            {
              label: "Out of Stock",
              value: activeInventory.filter((item) => Number(item.remaining) <= 0).length,
            },
          ]}
        />
        {inventory.length ? (
          <ul className={`work-panel ${styles.itemList}`} role="list">
            {inventory.map((item) => {
              const status = !item.is_active
                ? "Inactive"
                : Number(item.remaining) <= 0
                  ? "Out of Stock"
                  : item.is_low_stock
                    ? "Low Stock"
                    : "In Stock";
              return (
                <li key={item.id}>
                  <bdi lang="ar" dir="rtl">
                    {item.name_ar}
                  </bdi>
                  <span className={styles.stockValue}>
                    <strong>
                      {formatNumeric(item.remaining)} {displayUnit(item.unit)}
                    </strong>
                    <span data-stock-status={status}>{status}</span>
                  </span>
                </li>
              );
            })}
          </ul>
        ) : (
          <p className={`work-panel ${styles.empty}`}>No inventory items found.</p>
        )}
      </section>

      <section id="report-daily" className={styles.reportSection}>
        <h2 className={styles.title} id="daily-report">
          Daily Report
        </h2>
        <p className={styles.note}>
          A dash marks a meal or day with no saved count. Spending follows the date of each purchase bill.
        </p>
        {data.daily.length > 0 && (
          <p className={`${styles.note} ${styles.scrollHint}`}>
            Scroll the ledger horizontally for all columns.
          </p>
        )}
        <ReportTable
          heading="daily-report"
          firstColumn="Date"
          columns={[
            "Breakfast",
            "Lunch",
            "Dinner",
            "Total Visits",
            "IQD Spent",
            "USD Spent",
            "IQD Equivalent",
          ]}
          layout="daily"
          empty="No daily records for this period."
          rows={data.daily.map((day) => ({
            key: day.date,
            label: day.date,
            values: [
              day.recorded_meals.includes("breakfast") ? formatNumeric(day.breakfast) : "—",
              day.recorded_meals.includes("lunch") ? formatNumeric(day.lunch) : "—",
              day.recorded_meals.includes("dinner") ? formatNumeric(day.dinner) : "—",
              day.entry_count ? formatNumeric(day.total) : "—",
              formatNumeric(day.spent_iqd),
              formatNumeric(day.spent_usd, 2),
              formatNumeric(day.spent_iqd_equivalent),
            ],
          }))}
        />
      </section>
    </div>
  );
}
