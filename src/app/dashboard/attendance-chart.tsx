"use client";

import { useState } from "react";
import type { ReportsData } from "./reports/reports-dashboard";
import { formatDecimal } from "@/lib/format-numbers";

const series = ["breakfast", "lunch", "dinner"] as const;
const weekday = new Intl.DateTimeFormat("en-GB", { weekday: "short", timeZone: "UTC" });
const dayLabel = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", timeZone: "UTC" });

function tickGap(top: number) {
  const raw = Math.max(1, top / 4);
  const unit = 10 ** Math.floor(Math.log10(raw));
  return Math.ceil(([1, 1.5, 2, 2.5, 3, 4, 5, 6, 8, 10].find(n => n * unit >= raw) ?? 10) * unit);
}

export function AttendanceChart({ daily }: { daily: ReportsData["daily"] }) {
  const [grouped, setGrouped] = useState(true);
  const [selected, select] = useState<string | null>(null);
  const max = Math.max(1, ...daily.map(d => grouped ? Math.max(d.breakfast, d.lunch, d.dinner) : d.total));
  const gap = tickGap(max);
  return (
    <section className="work-panel week-card" aria-labelledby="week-title">
      <header className="feature-head">
        <h2 id="week-title">Weekly attendance</h2>
        <div className="week-mode" role="group" aria-label="Chart display">
          <button type="button" aria-pressed={grouped} onClick={() => setGrouped(true)}>By meal</button>
          <button type="button" aria-pressed={!grouped} onClick={() => setGrouped(false)}>Total</button>
        </div>
      </header>
      <div className="week-legend" aria-hidden="true">
        {(grouped ? series : ["total"]).map(item => <span key={item}><i data-ink={item}/>{item === "total" ? "All meals" : item}</span>)}
      </div>
      {!daily.length ? <p className="empty-note">No attendance records this week.</p> :
        <div className="week-chart" onMouseLeave={() => select(null)}>
          <div className="week-grid" aria-hidden="true">
            {[4,3,2,1,0].map(tick => <div key={tick}><span>{formatDecimal(tick * gap)}</span></div>)}
          </div>
          <div className="week-days">
            {daily.map((day, index) => {
              const date = new Date(day.date + "T12:00:00Z");
              const label = dayLabel.format(date);
              const shown = selected === day.date;
              const names = grouped ? series : ["total"] as const;
              const counts = series.map(meal => meal + " " + (day.recorded_meals.includes(meal) ? formatDecimal(day[meal]) : "not recorded"));
              return <button key={day.date} type="button" className="week-day"
                aria-label={label + (day.entry_count ? ": " + counts.join(", ") + ", total " + formatDecimal(day.total) : ", no saved attendance")}
                aria-expanded={shown}
                onMouseEnter={() => select(day.date)} onFocus={() => select(day.date)}
                onClick={() => select(day.date)} onBlur={() => select(null)}
                onKeyDown={event => { if (event.key === "Escape") select(null); }}>
                <span className="week-bars" aria-hidden="true">
                  {day.entry_count ? names.map((key, n) => (
                    <span data-ink={key} key={key} style={{height: day[key] / (4 * gap) * 100 + "%", animationDelay: (index * 42 + n * 45) + "ms"}} />
                  )) : <small>—</small>}
                </span>
                <time dateTime={day.date}>{weekday.format(date)}</time>
                {shown && <span className="week-tip" aria-hidden="true" data-side={index < 2 ? "left" : index >= daily.length - 2 ? "right" : undefined}>
                  <b>{label}</b>
                  {day.entry_count ? <>
                    {series.map(meal => <span key={meal}>{meal}<b>{day.recorded_meals.includes(meal) ? formatDecimal(day[meal]) : "—"}</b></span>)}
                    <span>Total<b>{formatDecimal(day.total)}</b></span>
                  </> : "No saved attendance"}
                </span>}
              </button>;
            })}
          </div>
        </div>}
    </section>
  );
}
