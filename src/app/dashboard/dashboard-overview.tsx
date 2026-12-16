"use client";

import { DailyPanel, AnimatedCount, percent } from "./insights/panels";
import { useState } from "react";
import type { Daily } from "./insights/model";
import { monthlyAttendanceHref, mealLabels } from "./monthly-attendance/attendance-rules";
import type { mealAttention } from "./monthly-attendance/month-data";
import Link from "next/link";
import {
  CalendarDays,
  ChartNoAxesCombined,
  Plus,
  ClipboardPenLine,
  PackageOpen,
  Package,
  Building2,
  ReceiptText,
  ChefHat,
  CircleCheck,
  ArrowUpRight,
  UsersRound,
  Sun,
  Sunrise,
  MoonStar,
  Wallet,
  LayoutDashboard,
  Table2,
  ShoppingCart,
  TrendingUp,
  TrendingDown,
  ArrowRight,
  ClipboardList,
} from "lucide-react";
import { useAppearance } from "@/components/appearance";
import { displayUnit, formatDecimal as fmt } from "@/lib/format-numbers";
import { AttendanceChart } from "./attendance-chart";
import { Spark, Contours } from "./visit-chart";
import { CompanyAttendance } from "./company-attendance";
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
const meals = ["breakfast", "lunch", "dinner"] as const;
const money = (v: number | null) => (v === null ? "—" : fmt(Math.round(v)));
const icons = { breakfast: Sunrise, lunch: Sun, dinner: MoonStar };
const dateFormat = new Intl.DateTimeFormat("en-GB", {
  day: "numeric",
  month: "short",
  year: "numeric",
  timeZone: "Asia/Baghdad",
});
const dayFormat = new Intl.DateTimeFormat("en-GB", { weekday: "short", timeZone: "Asia/Baghdad" });

export default function DashboardOverview({
  insights,
  today,
  todayReport,
  weeklyReport,
  inventory,
  activeCompanies,
  mealAttention,
}: Props) {
  const { summary, daily, companies, consumption } = todayReport;
  const row = daily.find((day) => day.date === today);
  const saved = !!row?.entry_count;
  const week = weeklyReport.summary;
  const active = inventory.filter((item) => item.is_active);
  const out = active.filter((item) => Number(item.remaining) <= 0);
  const low = active.filter((item) => item.is_low_stock && Number(item.remaining) > 0);
  const alerts = [...out, ...low];
  const report = "/dashboard/reports?from=" + today + "&to=" + today;
  const leaders = [...companies].sort((a, b) => b.total - a.total).slice(0, 6);
  const entry = monthlyAttendanceHref(today);
  const { enterprise, dark, update } = useAppearance();
  const [bars, setBars] = useState(false);
  const [details, showDetails] = useState(false);
  const date = new Date(today + "T12:00:00Z");
  const totals = weeklyReport.daily.map((day) => (day.entry_count ? day.total : null));
  const total = summary.total_visits;
  const visits = saved ? fmt(total) : "—";
  const extra = total - summary.iraqi_visits - summary.pakistani_visits;
  const yesterday = insights.rows.reduce((sum, r) => sum + (r.yesterday ?? 0), 0);
  const comparable = saved && yesterday > 0 && insights.rows.every((r) => r.complete && r.yesterdayComplete);
  const change = comparable ? 100 * (total / yesterday - 1) : null;
  const Direction = change !== null && change < 0 ? TrendingDown : TrendingUp;
  const trend =
    change === null ? null : (
      <span className="visit-trend" data-down={change < 0} title="Compared with yesterday">
        <Direction size={15} />
        {percent(change)}
      </span>
    );
  const dates = (
    <Link className="dashboard-date" href={report} title="Today’s report">
      <CalendarDays size={16} />
      <time dateTime={today}>
        <span>{dayFormat.format(date)}, </span>
        {dateFormat.format(date)}
      </time>
    </Link>
  );
  const switchView = (
    <button
      type="button"
      className="work-button change-view"
      aria-label={enterprise ? "Overview" : "Table view"}
      title={enterprise ? "Overview" : "Table view"}
      onClick={() => update({ view: enterprise ? "overview" : "operations" })}
    >
      {enterprise ? <LayoutDashboard size={17} /> : <Table2 size={17} />}
      <span>{enterprise ? "Overview" : "Table view"}</span>
    </button>
  );
  const record = (
    <Link className="work-button work-primary record-usage" href="/dashboard/consumption">
      <Plus size={18} />
      Record consumption
    </Link>
  );
  const header = (
    <header className="dash-head">
      <h1>{enterprise ? "Daily operations" : "Dashboard"}</h1>
      {dates}
      {switchView}
      {enterprise && (
        <Link className="work-button bill-link" href="/dashboard/purchases">
          <ShoppingCart size={17} />
          New purchase
        </Link>
      )}
      {enterprise && (
        <Link className="work-button enter-counts" href={entry}>
          <ClipboardPenLine size={17} />
          Enter attendance
        </Link>
      )}
      {(!dark || enterprise) && record}
    </header>
  );
  const byGroup = saved ? (
    <dl className="visit-groups">
      <div>
        <dt>Iraqi</dt>
        <dd>{fmt(summary.iraqi_visits)}</dd>
      </div>
      <div>
        <dt>Pakistani</dt>
        <dd>{fmt(summary.pakistani_visits)}</dd>
      </div>
      {extra > 0 && (
        <div>
          <dt>Other</dt>
          <dd>{fmt(extra)}</dd>
        </div>
      )}
    </dl>
  ) : null;
  const hero = (
    <div className="hero-numbers">
      <div className="meal-total-text">
        <h2>
          <UsersRound size={18} />
          Meal visits today
        </h2>
        <div>
          <strong>{visits}</strong>
          {trend && (
            <div>
              {trend}
              <small>vs yesterday</small>
            </div>
          )}
        </div>
        {!saved && <p>No attendance saved yet</p>}
      </div>
      {byGroup}
    </div>
  );
  const costMax = Math.max(1, ...insights.rows.map((r) => r.cost ?? 0));
  const statCards = (
    <div className="stat-cards">
      <Link href="#meal-insights" onClick={() => showDetails(true)} className="work-panel mini-stat">
        <h2>
          <i>
            <ChartNoAxesCombined size={18} />
          </i>
          <span>
            Tomorrow<span>’s forecast</span>
          </span>
        </h2>
        <div>
          <strong>
            {insights.forecast === null ? (
              "—"
            ) : (
              <AnimatedCount key={insights.forecast} value={insights.forecast} />
            )}
          </strong>{" "}
          visits
        </div>
        <small>7-day window</small>
        {!dark && <Spark data={totals} />}
      </Link>
      <Link href="#meal-insights" onClick={() => showDetails(true)} className="work-panel mini-stat">
        <h2>
          <i>
            <Wallet size={17} />
          </i>
          Cost per visit
        </h2>
        <div>
          <strong>{money(insights.perVisit)}</strong> IQD
        </div>
        <small>{insights.priced} of 3 meals priced</small>
        {!dark && (
          <span className="cost-spark" aria-hidden="true">
            {insights.rows.map((r) => (
              <i key={r.meal} data-ink={r.meal} style={{ height: (100 * (r.cost ?? 0)) / costMax + "%" }} />
            ))}
          </span>
        )}
      </Link>
      {dark && (
        <Link href={report} className="work-panel mini-stat">
          <h2>
            <i>
              <Building2 size={17} />
            </i>
            Leading company
          </h2>
          <div>
            <strong>
              <bdi>{insights.leader?.name ?? "—"}</bdi>
            </strong>
          </div>
          <small>
            {insights.leader ? fmt(insights.leader.visits) + " visits today" : "No recorded visits"}
          </small>
        </Link>
      )}
    </div>
  );
  const mealStatus = !mealAttention ? (
    <p className="ledger-note">Attendance status unavailable.</p>
  ) : !mealAttention.expectedGroups ? (
    <p className="ledger-note">No active attendance groups.</p>
  ) : (
    !mealAttention.unfinished.length && (
      <p className="all-counted">
        <CircleCheck size={16} />
        All groups recorded
      </p>
    )
  );
  const mealList = (
    <section className="work-panel by-meal">
      <header className="feature-head">
        <h2>Today’s meals</h2>
        <Link href={entry} className="ledger-link">
          Enter counts <ArrowUpRight size={15} />
        </Link>
      </header>
      <div className="meal-rings">
        {!dark && (
          <div className="meal-ring">
            <svg viewBox="0 0 108 108" aria-hidden="true">
              {total === 0 && <circle cx="54" cy="54" r="46" stroke="var(--line)" />}
              {row &&
                total > 0 &&
                meals.map((meal, i) => {
                  const fraction = (100 * row[meal]) / total;
                  const offset = (100 * meals.slice(0, i).reduce((n, k) => n + row[k], 0)) / total;
                  const gap = fraction === 100 ? 0 : Math.min(0.8, fraction * 0.16);
                  return (
                    <circle
                      key={meal}
                      cx="54"
                      cy="54"
                      r="46"
                      pathLength="100"
                      stroke={"var(--" + meal + ")"}
                      strokeDasharray={fraction - gap + " " + (100 - fraction + gap)}
                      strokeDashoffset={-offset}
                    />
                  );
                })}
            </svg>
            <div>
              <b>{visits}</b>visits
            </div>
          </div>
        )}
        <ul>
          {meals.map((meal) => {
            const progress = mealAttention?.unfinished.find((item) => item.meal === meal);
            const missing = progress?.recordedGroups === 0;
            const Icon = icons[meal];
            const value = row?.recorded_meals.includes(meal) ? row[meal] : null;
            const growth = insights.rows.find((item) => item.meal === meal)?.change ?? null;
            return (
              <li key={meal}>
                <Link href={monthlyAttendanceHref(today, meal)} data-meal={meal}>
                  <i className="meal-dot">{dark && <Icon size={22} />}</i>
                  <span>
                    {mealLabels[meal]}
                    {progress ? (
                      <small className="meal-progress" data-empty={missing}>
                        {missing ? "Missing" : "Partial"} · {progress.recordedGroups}/
                        {mealAttention?.expectedGroups}
                      </small>
                    ) : (
                      dark &&
                      value !== null &&
                      total > 0 && <small>{((100 * value) / total).toFixed(1)}% of visits</small>
                    )}
                  </span>
                  {dark && (
                    <div className="meal-spark">
                      <Spark
                        data={weeklyReport.daily.map((day) =>
                          day.recorded_meals.includes(meal) ? day[meal] : null,
                        )}
                      />
                    </div>
                  )}
                  <div>
                    <strong>{value === null ? "—" : fmt(value)}</strong>
                    {dark && growth !== null && (
                      <small className="growth" data-down={growth < 0}>
                        {percent(growth)}
                      </small>
                    )}
                  </div>
                </Link>
              </li>
            );
          })}
        </ul>
      </div>
      {(!dark || !mealAttention?.expectedGroups) && mealStatus}
      {dark && record}
    </section>
  );
  const stock = (
    <section className="work-panel stock-card">
      <header className="feature-head">
        <h2>
          Stock alerts{" "}
          <span className="alert-count" data-clear={!alerts.length}>
            {alerts.length}
          </span>
        </h2>
        <Link className="ledger-link" href="/dashboard/inventory?status=attention">
          Inventory <ArrowUpRight size={14} />
        </Link>
      </header>
      {!alerts.length ? (
        <p className="empty-note">
          <CircleCheck size={20} />
          {active.length ? "All active items are above their thresholds." : "No active food items."}
        </p>
      ) : (
        <>
          <ul className="alert-list">
            {alerts.slice(0, 4).map((item) => {
              const empty = Number(item.remaining) <= 0;
              const Icon = empty ? PackageOpen : Package;
              const unit = displayUnit(item.stock_unit);
              return (
                <li key={item.food_item_id} data-empty={empty}>
                  <span className="alert-icon">
                    <Icon size={19} aria-hidden="true" />
                  </span>
                  <div>
                    <Link
                      className="item-link"
                      href={"/dashboard/inventory?item=" + encodeURIComponent(item.food_item_id)}
                    >
                      <bdi lang="ar">{item.name_ar}</bdi>
                    </Link>
                    <small>
                      Threshold {fmt(item.low_stock_threshold)} {unit}
                    </small>
                  </div>
                  <div className="stock-left">
                    <strong>
                      {fmt(item.remaining)} {unit}
                    </strong>
                    <small>{empty ? "Out of stock" : "Low stock"}</small>
                  </div>
                </li>
              );
            })}
          </ul>
          {alerts.length > 4 && (
            <Link className="ledger-link" href="/dashboard/inventory?status=attention">
              View all {alerts.length} alerts
            </Link>
          )}
        </>
      )}
      {enterprise && (
        <Link href="/dashboard/inventory#purchase-plan" className="plan-link">
          <ClipboardList size={17} />
          Open purchase plan
          <ArrowRight size={16} />
        </Link>
      )}
    </section>
  );
  const company = (
    <section className="work-panel company-card">
      <header className="feature-head">
        <h2>Company attendance</h2>
        <Link className="ledger-link" href={report}>
          All reports <ArrowUpRight size={14} />
        </Link>
      </header>
      {leaders.length ? (
        <div className="table-scroll">
          <table className="company-table">
            <thead>
              <tr>
                <th>Company</th>
                <th>Iraqi</th>
                <th>Pakistani</th>
                {extra > 0 && <th>Other</th>}
                <th>Visits</th>
              </tr>
            </thead>
            <tbody>
              {leaders.map((company) => (
                <tr key={company.company_id}>
                  <th scope="row">
                    <bdi>{company.name}</bdi>
                  </th>
                  <td>{fmt(company.iraqi)}</td>
                  <td>{fmt(company.pakistani)}</td>
                  {extra > 0 && <td>{fmt(company.total - company.iraqi - company.pakistani)}</td>}
                  <td>{fmt(company.total)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <p className="empty-note">No company attendance saved today.</p>
      )}
      {(!leaders.length || companies.length > 6) && (
        <Link className="ledger-link" href="/dashboard/companies">
          {fmt(activeCompanies)} active companies
        </Link>
      )}
    </section>
  );
  const shares = leaders
    .slice(0, companies.length > 5 ? 4 : 5)
    .map((c) => ({ name: c.name, visits: c.total }));
  if (companies.length > 5)
    shares.push({ name: "Others", visits: total - shares.reduce((a, s) => a + s.visits, 0) });
  const distribution = (
    <section className="work-panel share-card">
      <header className="feature-head">
        <h2>Company share</h2>
        <Link href={report} className="ledger-link">
          All reports <ArrowUpRight size={14} />
        </Link>
      </header>
      {total ? (
        <>
          <div className="share-bar" aria-hidden="true">
            {shares.map((s, i) => (
              <i key={i} style={{ flex: s.visits }} />
            ))}
          </div>
          <ul>
            {shares.map((s, i) => (
              <li key={i}>
                <span>
                  <i />
                  <bdi>{s.name}</bdi>
                </span>
                <b>{fmt(s.visits)}</b> {((100 * s.visits) / total).toFixed(1)}%
              </li>
            ))}
          </ul>
        </>
      ) : (
        <p className="empty-note">{saved ? "No visits recorded." : "No attendance saved."}</p>
      )}
    </section>
  );
  return (
    <div className="dash-v45">
      {header}
      {enterprise ? (
        <div className="ops-board">
          <div className="work-panel op-totals">
            <Link className="meal-total-text" href={entry}>
              <span>
                <UsersRound size={17} />
                Meal visits<span> today</span>
              </span>
              <div>
                <strong>{visits}</strong>
                {trend}
              </div>
            </Link>
            <Link href="#meal-insights" onClick={() => showDetails(true)}>
              <span>
                <ChartNoAxesCombined size={17} />
                <span>Tomorrow’s </span>forecast
              </span>
              <div>
                <strong>{money(insights.forecast)}</strong>
                <small>visits</small>
              </div>
            </Link>
            <Link href="#meal-insights" onClick={() => showDetails(true)}>
              <span>
                <ReceiptText size={17} />
                <span>Estimated </span>cost per visit
              </span>
              <div>
                <strong>{money(insights.perVisit)}</strong>
                <small>IQD</small>
              </div>
            </Link>
            <Link href="/dashboard/purchases">
              <span>
                <Wallet size={17} />
                Purchases today
              </span>
              <div>
                <strong>{fmt(summary.total_iqd_equivalent)}</strong>
                <small>IQD</small>
              </div>
            </Link>
          </div>
          <CompanyAttendance companies={companies} today={today} />
          {stock}
          <div className="op-meals">
            {insights.rows.map((r) => {
              const Icon = icons[r.meal];
              return (
                <Link
                  className="work-panel"
                  data-meal={r.meal}
                  key={r.meal}
                  href={monthlyAttendanceHref(today, r.meal)}
                >
                  <header>
                    <i>
                      <Icon size={18} />
                    </i>
                    {mealLabels[r.meal]}
                    <b>
                      {money(r.today)} visits{r.today !== null && !r.complete ? " · Partial" : ""}
                    </b>
                  </header>
                  <dl>
                    <div>
                      <dt>Forecast tomorrow</dt>
                      <dd>{money(r.forecast)} visits</dd>
                    </div>
                    <div>
                      <dt>Est. food cost</dt>
                      <dd>{r.cost === null ? r.reason || "—" : money(r.cost) + " IQD"}</dd>
                    </div>
                  </dl>
                </Link>
              );
            })}
          </div>
          <AttendanceChart daily={weeklyReport.daily} />
        </div>
      ) : dark ? (
        <div className="night-board">
          <section className="work-panel night-hero">
            <Contours />
            <Link href={entry}>{hero}</Link>
            <button className="chart-type" type="button" aria-pressed={bars} onClick={() => setBars(!bars)}>
              <ChartNoAxesCombined size={15} />
              {bars ? "Trend" : "Last 7 days"}
            </button>
            {bars ? (
              <AttendanceChart daily={weeklyReport.daily} />
            ) : (
              <Spark data={totals} days={weeklyReport.daily} />
            )}
          </section>
          {mealList}
          {statCards}
          {distribution}
          {stock}
          {company}
        </div>
      ) : (
        <div className="day-board">
          <div className="day-top">
            <Link href={entry} className="day-hero">
              <Contours />
              {hero}
            </Link>
            {statCards}
          </div>
          <AttendanceChart daily={weeklyReport.daily} />
          {mealList}
          {company}
          {stock}
        </div>
      )}
      <div id="meal-insights">
        <DailyPanel data={insights} open={details} toggle={() => showDetails(!details)} />
      </div>
      <div className="extra-panels">
        <section className="work-panel spending-card">
          <header className="feature-head">
            <h2>Purchases today</h2>
            <Link className="ledger-link" href="/dashboard/purchases">
              <Plus size={16} />
              New bill
            </Link>
          </header>
          <strong className="spend-amount">
            {fmt(summary.total_iqd_equivalent)} <small>IQD</small>
          </strong>
          <dl className="day-detail">
            <div>
              <dt>Purchase bills</dt>
              <dd>{fmt(summary.bill_count)}</dd>
            </div>
            <div>
              <dt>IQD bills</dt>
              <dd>{fmt(summary.purchases_iqd)} IQD</dd>
            </div>
            <div>
              <dt>USD bills</dt>
              <dd>${fmt(summary.purchases_usd, 2)}</dd>
            </div>
          </dl>
          <p className="ledger-note">Converted at the rate on each bill.</p>
        </section>

        <section className="work-panel usage-card">
          <header className="feature-head">
            <h2>
              <ChefHat size={20} />
              Consumption today
            </h2>
            <Link className="ledger-link" href="/dashboard/consumption">
              {fmt(summary.consumption_count)} records
            </Link>
          </header>
          {!consumption.length ? (
            <p className="empty-note">No consumption saved today.</p>
          ) : (
            <dl className="day-detail">
              {consumption.slice(0, 6).map((item) => (
                <div key={item.food_item_id}>
                  <dt>
                    <bdi lang="ar">{item.name_ar}</bdi>
                  </dt>
                  <dd>
                    {fmt(item.quantity)} {displayUnit(item.unit)}
                  </dd>
                </div>
              ))}
            </dl>
          )}
        </section>
        <section className="work-panel weekly-totals">
          <header className="feature-head">
            <h2>
              <ReceiptText size={19} />
              Last 7 days
            </h2>
            <Link className="ledger-link" href="/dashboard/reports">
              Reports
            </Link>
          </header>
          <dl className="day-detail">
            <div>
              <dt>Meal visits</dt>
              <dd>{fmt(week.total_visits)}</dd>
            </div>
            <div>
              <dt>Purchase bills</dt>
              <dd>{fmt(week.bill_count)}</dd>
            </div>
            <div>
              <dt>Spending</dt>
              <dd>{fmt(week.total_iqd_equivalent)} IQD</dd>
            </div>
          </dl>
        </section>
      </div>
    </div>
  );
}
