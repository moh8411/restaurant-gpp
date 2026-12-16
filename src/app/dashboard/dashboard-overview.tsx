import { DailyPanel } from "./insights/panels";
import type { Daily } from "./insights/model";
import { monthlyAttendanceHref } from "./monthly-attendance/attendance-rules";
import type { mealAttention } from "./monthly-attendance/month-data";
import Link from "next/link";
import { CalendarDays, ChartNoAxesCombined, Plus, Utensils, ClipboardPenLine, PackageOpen, Package, Building2, ReceiptText, ChefHat, CircleCheck } from "lucide-react";
import { PageHeading } from "@/components/page-heading";
import { displayUnit, formatDecimal as fmt } from "@/lib/format-numbers";
import { AttendanceChart } from "./attendance-chart";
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
  insights: Daily;
  today: string;
  todayReport: ReportsData;
  weeklyReport: ReportsData;
  inventory: DashboardStockItem[];
  activeCompanies: number;
  mealAttention: ReturnType<typeof mealAttention> | null;
};

const fullDate = new Intl.DateTimeFormat("en-US", {
  weekday: "long", year: "numeric", month: "long", day: "numeric", timeZone: "Asia/Baghdad",
});
const meals = ["breakfast", "lunch", "dinner"] as const;

export default function DashboardOverview({ insights, today, todayReport, weeklyReport, inventory, activeCompanies, mealAttention }: Props) {
  const { summary, daily, companies, consumption } = todayReport;
  const row = daily.find(day => day.date === today);
  const saved = !!row?.entry_count;
  const week = weeklyReport.summary;
  const active = inventory.filter(item => item.is_active);
  const out = active.filter(item => Number(item.remaining) <= 0);
  const low = active.filter(item => item.is_low_stock && Number(item.remaining) > 0);
  const alerts = [...out, ...low];
  const report = "/dashboard/reports?from=" + today + "&to=" + today;
  const leaders = [...companies].sort((a, b) => b.total - a.total).slice(0, 6);
  const entry = monthlyAttendanceHref(today);

  return (
    <div className="overview">
      <PageHeading title="Dashboard" description={
        <time dateTime={today}><CalendarDays size={16} aria-hidden="true" />{fullDate.format(new Date(today + "T12:00:00Z"))}</time>
      } actions={<>
        <Link className="work-button" href={report}><ChartNoAxesCombined size={18} />Today’s report</Link>
        <Link className="work-button work-primary" href="/dashboard/consumption"><Plus size={19} />Record consumption</Link>
      </>} />

      <div className="overview-layout">
        <Link className="meal-total" href={entry} aria-label={saved ? undefined : "Enter today’s meal attendance"}>
          <div className="meal-total-text">
            <h2><Utensils size={18} aria-hidden="true" />Meal visits today</h2>
            <strong>{saved ? fmt(summary.total_visits) : "—"}</strong>
            {!saved ? <p>No attendance saved yet</p> :
              <dl>
                <div><dt>Iraqi</dt><dd>{fmt(summary.iraqi_visits)}</dd></div>
                <div><dt>Pakistani</dt><dd>{fmt(summary.pakistani_visits)}</dd></div>
              </dl>}
          </div>
        </Link>

        <section className="work-panel by-meal">
          <header className="feature-head">
            <h2>Today’s meals</h2>
            <Link className="ledger-link" href={entry}><ClipboardPenLine size={16} />Enter counts</Link>
          </header>
          <ul>
            {meals.map(meal => {
              const progress = mealAttention?.unfinished.find(item => item.meal === meal);
              const missing = progress?.recordedGroups === 0;
              return (
                <li key={meal}>
                  <Link href={monthlyAttendanceHref(today, meal)}>
                    <span>{meal}
                      {progress && (
                        <small className="meal-progress" data-empty={missing}>
                          {missing ? "Missing" : "Partial"} · {progress.recordedGroups}/{mealAttention?.expectedGroups}
                        </small>)}
                    </span>
                    <div className="meal-track" aria-hidden="true">
                      <i data-ink={meal} style={{width: (row && row.total ? row[meal] / row.total * 100 : 0) + "%"}} />
                    </div>
                    <strong>{row?.recorded_meals.includes(meal) ? fmt(row[meal]) : "—"}</strong>
                  </Link>
                </li>
              );
            })}
          </ul>
          {!mealAttention ? <p className="ledger-note">Attendance status unavailable.</p> :
            !mealAttention.expectedGroups ? <p className="ledger-note">No active attendance groups.</p> :
            !mealAttention.unfinished.length && <p className="all-counted"><CircleCheck size={15} />All groups recorded</p>}
        </section>

        <DailyPanel data={insights} />
        <AttendanceChart daily={weeklyReport.daily} />

        <section className="work-panel stock-card">
          <header className="feature-head">
            <h2>Stock alerts <span className="alert-count" data-clear={!alerts.length}>{alerts.length}</span></h2>
            <Link className="ledger-link" href="/dashboard/inventory?status=attention">View inventory</Link>
          </header>
          {!alerts.length ? <p className="empty-note"><CircleCheck size={20} />{active.length ? "All active items are above their thresholds." : "No active food items."}</p> : <>
            <ul className="alert-list">
              {alerts.slice(0,6).map(item => {
                const empty = Number(item.remaining) <= 0;
                const Icon = empty ? PackageOpen : Package;
                const unit = displayUnit(item.stock_unit);
                return <li key={item.food_item_id} data-empty={empty}>
                  <span className="alert-icon"><Icon size={19} aria-hidden="true" /></span>
                  <div><Link className="item-link" href={"/dashboard/inventory?item=" + encodeURIComponent(item.food_item_id)}><bdi lang="ar">{item.name_ar}</bdi></Link><small>Threshold {fmt(item.low_stock_threshold)} {unit}</small></div>
                  <div className="stock-left"><strong>{fmt(item.remaining)} {unit}</strong><small>{empty ? "Out of stock" : "Low stock"}</small></div>
                </li>;
              })}
            </ul>
            {alerts.length > 6 && <Link className="ledger-link" href="/dashboard/inventory?status=attention">View all {alerts.length} alerts</Link>}
          </>}
        </section>

        <section className="work-panel company-card">
          <header className="feature-head">
            <h2>Company attendance</h2>
            <Link className="ledger-link" href="/dashboard/companies"><Building2 size={16} />{fmt(activeCompanies)} active</Link>
          </header>
          {leaders.length ? <div className="table-scroll">
            <table className="company-table">
              <thead><tr><th>Company</th><th>Iraqi</th><th>Pakistani</th><th>Total</th></tr></thead>
              <tbody>{leaders.map(company => (
                <tr key={company.company_id}>
                  <th scope="row"><bdi>{company.name}</bdi></th>
                  <td>{fmt(company.iraqi)}</td><td>{fmt(company.pakistani)}</td><td>{fmt(company.total)}</td>
                </tr>
              ))}</tbody>
            </table>
          </div> : <p className="empty-note">No company attendance saved today.</p>}
        </section>

        <section className="work-panel spending-card">
          <header className="feature-head">
            <h2>Purchases today</h2>
            <Link className="ledger-link" href="/dashboard/purchases"><Plus size={16} />New bill</Link>
          </header>
          <strong className="spend-amount">{fmt(summary.total_iqd_equivalent)} <small>IQD</small></strong>
          <dl className="day-detail">
            <div><dt>Purchase bills</dt><dd>{fmt(summary.bill_count)}</dd></div>
            <div><dt>IQD bills</dt><dd>{fmt(summary.purchases_iqd)} IQD</dd></div>
            <div><dt>USD bills</dt><dd>${fmt(summary.purchases_usd, 2)}</dd></div>
          </dl>
          <p className="ledger-note">Converted at the rate on each bill.</p>
        </section>

        <section className="work-panel usage-card">
          <header className="feature-head">
            <h2><ChefHat size={20} />Consumption today</h2>
            <Link className="ledger-link" href="/dashboard/consumption">{fmt(summary.consumption_count)} records</Link>
          </header>
          {!consumption.length ? <p className="empty-note">No consumption saved today.</p> :
            <dl className="day-detail">{consumption.slice(0,6).map(item => <div key={item.food_item_id}>
              <dt><bdi lang="ar">{item.name_ar}</bdi></dt><dd>{fmt(item.quantity)} {displayUnit(item.unit)}</dd>
            </div>)}</dl>}
        </section>
        <section className="work-panel weekly-totals">
          <header className="feature-head">
            <h2><ReceiptText size={19} />Last 7 days</h2>
            <Link className="ledger-link" href="/dashboard/reports">Reports</Link>
          </header>
          <dl className="day-detail">
            <div><dt>Meal visits</dt><dd>{fmt(week.total_visits)}</dd></div>
            <div><dt>Purchase bills</dt><dd>{fmt(week.bill_count)}</dd></div>
            <div><dt>Spending</dt><dd>{fmt(week.total_iqd_equivalent)} IQD</dd></div>
          </dl>
        </section>
      </div>
    </div>
  );
}
