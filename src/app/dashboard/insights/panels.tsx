"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { BadgeDollarSign, Building2, ChevronDown, ChartNoAxesCombined, ShoppingBasket } from "lucide-react";
import { displayUnit } from "@/lib/format-numbers";
import { mealLabels } from "../monthly-attendance/attendance-rules";
import { type Daily, type Plan, toBuy } from "./model";

const number = new Intl.NumberFormat("en-US", { maximumFractionDigits: 0 });
const decimal = new Intl.NumberFormat("en-US", { maximumFractionDigits: 3 });
const show = (v: number | null) => (v === null ? "—" : number.format(v));
export const percent = (v: number | null) => (v === null ? "—" : (v > 0 ? "+" : "") + v.toFixed(1) + "%");

export function AnimatedCount({ value }: { value: number }) {
  const [display, setDisplay] = useState(value);
  useEffect(() => {
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const start = performance.now();
    let frame = 0;
    function tick(time: number) {
      const t = Math.min(1, Math.max(0, (time - start) / 500));
      setDisplay(Math.round(value * (1 - Math.pow(1 - t, 3))));
      if (t < 1) frame = requestAnimationFrame(tick);
    }
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [value]);
  return (
    <span aria-label={show(value)}>
      <span aria-hidden="true">{show(display)}</span>
    </span>
  );
}

export function DailyPanel({ data }: { data: Daily }) {
  const [open, setOpen] = useState(false);
  return (
    <section className="work-panel daily-panel" aria-label="Meal insights">
      <div className="insight-summary">
        <div>
          <span>
            <ChartNoAxesCombined /> Tomorrow’s forecast
          </span>
          <strong>{data.forecast === null ? "—" : <AnimatedCount value={data.forecast} />}</strong>
          <small>visits · 7-day window</small>
        </div>
        <div>
          <span>
            <Building2 /> Leading company
          </span>
          <strong>
            <bdi>{data.leader?.name ?? "—"}</bdi>
          </strong>
          <small>{data.leader ? show(data.leader.visits) + " visits today" : "No recorded visits"}</small>
        </div>
        <div>
          <span>
            <BadgeDollarSign /> Est. IQD / visit
          </span>
          <strong>{show(data.perVisit)}</strong>
          <small>{data.priced} of 3 meals priced</small>
        </div>
        <button
          className="work-button"
          type="button"
          aria-expanded={open}
          aria-controls="meal-details"
          onClick={() => setOpen(!open)}
        >
          Meal costs & trends <ChevronDown size={16} />
        </button>
      </div>
      <div id="meal-details" hidden={!open}>
        <div className="insight-scroll" tabIndex={0} role="region" aria-label="Costs and attendance">
          <table className="insight-table">
            <thead>
              <tr>
                <th>Meal</th>
                <th>Today</th>
                <th>Yesterday</th>
                <th>Change</th>
                <th>Tomorrow</th>
                <th>Est. cost · IQD</th>
                <th>IQD / visit</th>
              </tr>
            </thead>
            <tbody>
              {data.rows.map((r) => (
                <tr key={r.meal}>
                  <th scope="row">{mealLabels[r.meal]}</th>
                  <td>
                    {show(r.today)}
                    {!r.complete && r.today !== null && "*"}
                  </td>
                  <td>
                    {show(r.yesterday)}
                    {!r.yesterdayComplete && r.yesterday !== null && "*"}
                  </td>
                  <td>
                    <span className="trend" data-way={Math.sign(r.change ?? 0)}>
                      {percent(r.change)}
                    </span>
                  </td>
                  <td>
                    {show(r.forecast)} <small>({r.days}d)</small>
                  </td>
                  <td>{r.reason || show(r.cost)}</td>
                  <td>{show(r.perVisit)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p>
          * Partial counts. Change uses complete meals with a nonzero baseline. Tomorrow uses each meal’s
          complete days in the last seven, including today. Sample days appear in brackets.
        </p>
        <p>
          Ingredient use × weighted purchase price through the meal date, using each bill’s exchange rate.
          Cost per visit includes only fully priced meals with complete counts and positive visits.
        </p>
        <Link className="ledger-link" href="/dashboard/reports/companies">
          Monthly company reports →
        </Link>
      </div>
    </section>
  );
}

export function StockPlan({ plan }: { plan: Plan | null }) {
  const [horizon, setHorizon] = useState(7);
  const [all, setAll] = useState(false);
  if (!plan) return <p className="work-panel p-4">Usage unavailable. Purchase suggestions are paused.</p>;
  if (!plan.items.length) return null;
  const items = plan.items.map((item) => ({ ...item, buy: toBuy(item, horizon) }));
  const orders = items.filter((item) => item.buy > 0);
  return (
    <details className="work-panel stock-plan" id="purchase-plan">
      <summary>
        <ShoppingBasket size={20} /> Purchase plan{" "}
        <span>
          {orders.length} suggested · {horizon} days
        </span>
        <ChevronDown size={18} />
      </summary>
      <div>
        <div className="insight-tools">
          <label>
            Cover{" "}
            <select value={horizon} onChange={(e) => setHorizon(Number(e.target.value))}>
              {[3, 7, 14, 30].map((n) => (
                <option value={n} key={n}>
                  {n} days
                </option>
              ))}
            </select>
          </label>
          <label>
            <input type="checkbox" checked={all} onChange={(e) => setAll(e.target.checked)} /> Show all active
            items
          </label>
          <Link className="ledger-link" href="/dashboard/purchases">
            New purchase →
          </Link>
        </div>
        <p>
          Usage logged on {plan.days} of the last 7 full days. Daily rate = quantity used ÷ 7. Missing entries
          may understate demand. The target is the larger of planned usage and the stock threshold.
        </p>
        <div className="insight-scroll" role="region" tabIndex={0} aria-label="Stock projections">
          <table className="insight-table">
            <thead>
              <tr>
                <th>Ingredient</th>
                <th>Balance</th>
                <th>Used / day</th>
                <th>Days left</th>
                <th>Buy</th>
              </tr>
            </thead>
            <tbody>
              {(all ? items : orders).map((i) => (
                <tr key={i.id}>
                  <th scope="row">
                    <bdi>{i.name}</bdi> · {displayUnit(i.unit)}
                  </th>
                  <td>{decimal.format(i.balance)}</td>
                  <td>{i.rate > 0 ? decimal.format(i.rate) : "—"}</td>
                  <td>{i.days === null ? "—" : i.days.toFixed(1)}</td>
                  <td>
                    <strong>
                      {decimal.format(i.buy)} {displayUnit(i.unit)}
                    </strong>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {!orders.length && !all && <p>No purchases suggested for this window.</p>}
      </div>
    </details>
  );
}
