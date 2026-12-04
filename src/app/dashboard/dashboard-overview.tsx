import Link from "next/link";
import type { ReactNode } from "react";
import { AlertTriangle, ArrowUpRight, ChefHat, Moon, Sun, Sunrise } from "lucide-react";
import { PageHeading, SummaryStrip } from "@/components/page-heading";
import { displayUnit, formatDecimal as formatNumber } from "@/lib/format-numbers";
import { monthlyAttendanceHref } from "./monthly-attendance/attendance-rules";
import type { loadMealAttention } from "./meal-attention";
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
  mealAttention: Awaited<ReturnType<typeof loadMealAttention>> | null;
};

const stockAlertsHref = "/dashboard/inventory?status=attention";

const fullDate = new Intl.DateTimeFormat("en-US", {
  weekday: "long", year: "numeric", month: "long", day: "numeric", timeZone: "Asia/Baghdad",
});
const shortDate = new Intl.DateTimeFormat("en-US", {
  day: "2-digit", month: "short", timeZone: "UTC",
});

function LedgerSection({ title, actions, children }: {
  title: string;
  actions?: ReactNode;
  children: ReactNode;
}) {
  return (
    <section className="work-panel overview-section">
      <header className="overview-section-head">
        <h2>{title}</h2>
        {actions}
      </header>
      {children}
    </section>
  );
}

function SectionLink({ href, children }: { href: string; children: ReactNode }) {
  return (
    <Link className="ledger-link" href={href}>
      {children}<ArrowUpRight size={15} aria-hidden="true" />
    </Link>
  );
}

function AttendanceChart({ daily }: { daily: ReportsData["daily"] }) {
  const maximum = Math.max(1, ...daily.map((day) => day.total));
  const totalVisits = daily.reduce((sum, day) => sum + day.total, 0);
  const series = [
    { key: "breakfast", label: "Breakfast" },
    { key: "lunch", label: "Lunch" },
    { key: "dinner", label: "Dinner" },
  ] as const;

  return (
    <LedgerSection title="Seven-Day Attendance" actions={<SectionLink href="/dashboard/reports">Open Detailed Reports</SectionLink>}>
      {daily.length === 0 ? <p className="ledger-note">No attendance records for this period.</p> : (
        <div className="overview-chart">
          <p><strong>{formatNumber(totalVisits)}</strong> meal visits</p>
          <ul aria-label="Chart legend" className="overview-chart-legend">
            {series.map(({ key, label }) => <li key={key}><span data-meal={key} />{label}</li>)}
          </ul>
          <ol className="overview-chart-rows">
            {daily.map((day) => (
              <li key={day.date}>
                <time dateTime={day.date}>{shortDate.format(new Date(day.date + "T12:00:00Z"))}</time>
                <div className="overview-chart-track" aria-hidden="true">
                  {series.map(({ key }) => (
                    <span key={key} data-meal={key} style={{ width: (day[key] / maximum) * 100 + "%" }} />
                  ))}
                </div>
                <span className="sr-only">
                  {day.entry_count > 0 ? series.map(({ key, label }) => label + " " + formatNumber(day[key])).join(", ") : "No saved attendance"}
                </span>
                <strong>{day.entry_count > 0 ? formatNumber(day.total) : "—"}</strong>
              </li>
            ))}
          </ol>
          <p className="text-xs text-slate-600">A dash means no counts were saved for that date.</p>
        </div>
      )}
    </LedgerSection>
  );
}

export default function DashboardOverview({ today, todayReport, weeklyReport, inventory, activeCompanies, mealAttention }: Props) {
  const todaySummary = todayReport.summary;
  const weeklySummary = weeklyReport.summary;
  const todayRow = todayReport.daily.find((row) => row.date === today);
  const attendanceSaved = (todayRow?.entry_count ?? 0) > 0;
  const meals = [
    { label: "Breakfast", value: todayRow?.breakfast ?? 0, icon: Sunrise },
    { label: "Lunch", value: todayRow?.lunch ?? 0, icon: Sun },
    { label: "Dinner", value: todayRow?.dinner ?? 0, icon: Moon },
  ];
  const activeItems = inventory.filter((item) => item.is_active);
  const outOfStock = activeItems.filter((item) => Number(item.remaining) <= 0);
  const lowStock = activeItems.filter((item) => Number(item.remaining) > 0 && item.is_low_stock);
  const stockAlerts = [...outOfStock, ...lowStock];
  const companyAttendance = [...todayReport.companies].sort((a, b) => b.total - a.total).slice(0, 6);
  const consumption = todayReport.consumption.slice(0, 6);
  const todaysReportLink = `/dashboard/reports?from=${today}&to=${today}`;
  const todaysAttendanceLink = monthlyAttendanceHref(today);
  const serviceMetrics = [
    { label: "Today's Meal Visits", value: formatNumber(todaySummary.total_visits), href: todaysAttendanceLink },
    { label: "Today's Purchases", value: formatNumber(todaySummary.total_iqd_equivalent) + " IQD", href: "/dashboard/purchases" },
    { label: "Active Companies", value: formatNumber(activeCompanies), href: "/dashboard/companies" },
    { label: "Inventory Alerts", value: formatNumber(stockAlerts.length), href: stockAlertsHref },
  ];

  return (
    <div className="operations-page overview">
      <PageHeading title="Dashboard Overview"
        description={<time dateTime={today}>{fullDate.format(new Date(today + "T12:00:00Z"))}</time>}
        actions={<>
          <Link className="work-button work-primary" href="/dashboard/consumption"><ChefHat size={17} aria-hidden="true" /> Record Food Consumption</Link>
          <Link className="work-button" href={todaysReportLink}>View Today’s Report</Link>
        </>}
      />

      <div className="overview-columns overview-priorities">
        <LedgerSection title="Unfinished Meals" actions={<SectionLink href={todaysAttendanceLink}>Monthly Attendance</SectionLink>}>
          {mealAttention === null ? <p className="ledger-note">Unable to check meal attendance.</p>
            : mealAttention.expectedGroups === 0 ? <p className="ledger-note">No active attendance groups are configured.</p>
            : mealAttention.unfinished.length === 0 ? <p className="ledger-note">All expected counts are recorded for today.</p>
            : (
              <ul className="overview-alert-rows">
                {mealAttention.unfinished.map(({ meal, recordedGroups }) => (
                  <li key={meal}>
                    <Link href={monthlyAttendanceHref(today, meal)}>
                      <span><strong>{meal[0].toUpperCase() + meal.slice(1)}</strong><small data-alert={recordedGroups ? "warning" : "urgent"}>{recordedGroups ? "Partial" : "Missing"}</small></span>
                      <span className="overview-alert-value">{formatNumber(recordedGroups)} of {formatNumber(mealAttention.expectedGroups)} groups recorded</span>
                      <ArrowUpRight size={16} aria-hidden="true" />
                    </Link>
                  </li>
                ))}
              </ul>
            )}
        </LedgerSection>

        <LedgerSection title="Stock Alerts" actions={<SectionLink href={stockAlertsHref}>View Stock Alerts</SectionLink>}>
          {stockAlerts.length === 0 ? <p className="ledger-note">
            {inventory.length ? "No active items are low or out of stock." : "No food items registered yet."}
          </p> : (
            <>
              <p className="ledger-note overview-alert-line"><AlertTriangle size={17} aria-hidden="true" />
                {outOfStock.length} out of stock, {lowStock.length} low stock
              </p>
              <ul className="overview-alert-rows">
                {stockAlerts.slice(0, 6).map((item) => {
                  const out = Number(item.remaining) <= 0;
                  const unit = displayUnit(item.stock_unit);
                  return (
                    <li key={item.food_item_id}>
                      <Link href={`/dashboard/inventory?item=${encodeURIComponent(item.food_item_id)}`}>
                        <span><bdi lang="ar">{item.name_ar}</bdi><small data-alert={out ? "urgent" : "warning"}>{out ? "Out of stock" : "Low stock"}</small></span>
                        <span className="overview-alert-value"><strong>{formatNumber(item.remaining)} {unit}</strong><small>Threshold {formatNumber(item.low_stock_threshold)} {unit}</small></span>
                        <ArrowUpRight size={16} aria-hidden="true" />
                      </Link>
                    </li>
                  );
                })}
              </ul>
              {stockAlerts.length > 6 && <p className="ledger-note">{stockAlerts.length - 6} more items need attention.</p>}
            </>
          )}
        </LedgerSection>
      </div>

      <SummaryStrip items={serviceMetrics.map(({ label, value, href }) => ({
        label, value: <Link className="overview-metric" href={href} aria-label={label + ": " + value}>
          {value}<ArrowUpRight size={17} aria-hidden="true" />
        </Link>,
      }))} />

      <div className="overview-columns">
        <LedgerSection title="Today's Meal Attendance"
          actions={<SectionLink href={todaysAttendanceLink}>Enter Attendance</SectionLink>}>
          {!attendanceSaved && <p className="ledger-notice">Today’s meal counts are pending. Displayed zeros are unconfirmed.</p>}
          <dl className="overview-rows">
            {meals.map(({ label, value, icon: Icon }) => (
              <div key={label}><dt><Icon size={17} aria-hidden="true" />{label}</dt><dd>{formatNumber(value)}</dd></div>
            ))}
            <div className="overview-subtotal"><dt>Iraqi Visits</dt><dd>{formatNumber(todaySummary.iraqi_visits)}</dd></div>
            <div className="overview-subtotal"><dt>Pakistani Visits</dt><dd>{formatNumber(todaySummary.pakistani_visits)}</dd></div>
          </dl>
          <p className="ledger-note">Each meal visit is counted separately.</p>
        </LedgerSection>

        <AttendanceChart daily={weeklyReport.daily} />
        <LedgerSection title="Today's Purchase Spending" actions={<SectionLink href="/dashboard/purchases">New Purchase</SectionLink>}>
          <dl className="overview-rows">
            <div><dt>IQD Bills</dt><dd>{formatNumber(todaySummary.purchases_iqd)} IQD</dd></div>
            <div><dt>USD Bills</dt><dd>${formatNumber(todaySummary.purchases_usd, 2)}</dd></div>
            <div><dt>Number of Bills</dt><dd>{formatNumber(todaySummary.bill_count)}</dd></div>
            <div className="overview-subtotal"><dt>Total IQD Equivalent</dt><dd>{formatNumber(todaySummary.total_iqd_equivalent)} IQD</dd></div>
          </dl>
          <p className="ledger-note">Uses the exchange rate saved on each USD bill.</p>
        </LedgerSection>

        <LedgerSection title="Today's Company Attendance" actions={<SectionLink href={todaysAttendanceLink}>Open Attendance</SectionLink>}>
          {companyAttendance.length === 0 ? <p className="ledger-note">No company attendance recorded today.</p> : (
            <ul className="overview-rows">{companyAttendance.map((company) => (
              <li key={company.company_id}>
                <div><bdi>{company.name}</bdi><small>Iraqi {formatNumber(company.iraqi)}, Pakistani {formatNumber(company.pakistani)}</small></div>
                <strong>{formatNumber(company.total)}</strong>
              </li>
            ))}</ul>
          )}
        </LedgerSection>
        <LedgerSection title="Today's Food Consumption" actions={<SectionLink href="/dashboard/consumption">Open Consumption</SectionLink>}>
          {consumption.length === 0 ? <p className="ledger-note">No food consumption recorded today.</p> : (
            <ul className="overview-rows">{consumption.map((item) => (
              <li key={item.food_item_id}><bdi lang="ar">{item.name_ar}</bdi><strong>{formatNumber(item.quantity)} {displayUnit(item.unit)}</strong></li>
            ))}</ul>
          )}
          <p className="ledger-note">{formatNumber(todaySummary.consumption_count)} records</p>
        </LedgerSection>
      </div>

      <LedgerSection title="Last Seven Days at a Glance" actions={<SectionLink href="/dashboard/reports">Detailed Reports</SectionLink>}>
        <SummaryStrip items={[
          { label: "Meal Visits", value: formatNumber(weeklySummary.total_visits) },
          { label: "Purchase Bills", value: formatNumber(weeklySummary.bill_count) },
          { label: "Purchase Spending", value: formatNumber(weeklySummary.total_iqd_equivalent) + " IQD" },
        ]} />
      </LedgerSection>
    </div>
  );
}
