"use client";
import { useId, useState } from "react";
import { formatDecimal as fmt } from "@/lib/format-numbers";
import type { ReportsData } from "./reports/reports-dashboard";

type Points = (number | null)[];
type Day = ReportsData["daily"][number];
const weekday = new Intl.DateTimeFormat("en-GB", { weekday: "short", timeZone: "UTC" });

function scale(series: Points) {
  const values = series.filter((v) => v !== null);
  const min = Math.min(...values),
    max = Math.max(...values);
  const step = Math.max(1, Math.ceil((max - min) / 3));
  const base = 10 ** Math.floor(Math.log10(step));
  const gap = Math.ceil(step / base) * base;
  const start = values.length ? Math.max(0, Math.floor(min / gap) * gap - (max === min ? gap : 0)) : 0;
  const top = start + Math.max(gap * 3, Math.ceil(((values.length ? max : 0) - start) / 3) * 3);
  return { start, top };
}

function curves(data: Points, start: number, top: number) {
  const parts: string[] = [];
  const blocks: string[] = [];
  let d = "",
    first = 0,
    previous = 0,
    priorY = 0;
  const points = data.map((v, i) => ({
    x: (1000 * i) / Math.max(1, data.length - 1),
    y: v === null ? null : 100 * (1 - (v - start) / (top - start)),
  }));
  for (const { x, y } of [...points, { x: 0, y: null }]) {
    if (y === null) {
      if (d) {
        parts.push(d);
        blocks.push(d + " L" + previous + " 100 L" + first + " 100 Z");
        d = "";
      }
      continue;
    }
    if (!d) {
      d = "M" + x + " " + y;
      first = x;
    } else {
      const mid = (previous + x) / 2;
      d += " C" + mid + " " + priorY + " " + mid + " " + y + " " + x + " " + y;
    }
    previous = x;
    priorY = y;
  }
  return { points, stroke: parts.join(" "), fill: blocks.join(" ") };
}

export function Spark({ data, days }: { data: Points; days?: Day[] }) {
  const id = "spark" + useId().replace(/[^a-zA-Z0-9]/g, "");
  const [selected, setSelected] = useState<number | null>(null);
  const { start, top } = scale(data);
  const { points, stroke, fill } = curves(data, start, top);
  const current = selected ?? points.length - 1;
  const empty = data.every((v) => v === null);
  if (empty) return days ? <p className="empty-note">No attendance saved in the last 7 days.</p> : null;
  return (
    <div className={days ? "week-path" : "mini-path"} aria-hidden={days ? undefined : true}>
      {days &&
        [0, 1, 2, 3].map((tick) => (
          <span key={tick} className="path-tick" style={{ top: (tick * 100) / 3 + "%" }}>
            <span>{fmt(Math.round(top - ((top - start) * tick) / 3))}</span>
          </span>
        ))}
      <svg viewBox="0 0 1000 100" preserveAspectRatio="none" aria-hidden="true">
        <defs>
          <linearGradient id={id} x1="0" y1="0" x2="0" y2="1">
            <stop stopColor="currentColor" stopOpacity=".4" />
            <stop offset="1" stopColor="currentColor" stopOpacity="0" />
          </linearGradient>
          <linearGradient id={id + "line"}>
            <stop stopColor="#74bfff" />
            <stop offset=".65" stopColor="currentColor" />
            <stop offset="1" stopColor="#68ffca" />
          </linearGradient>
        </defs>
        <path d={fill} fill={"url(#" + id + ")"} />
        <path
          d={stroke}
          pathLength={1}
          strokeDasharray="1"
          className="spark-stroke"
          fill="none"
          stroke={days ? "url(#" + id + "line)" : "currentColor"}
          strokeWidth={days ? 3.6 : 2.3}
          vectorEffect="non-scaling-stroke"
          strokeLinecap="round"
        />
      </svg>
      {points.map(({ x, y }, i) => {
        const left = x / 10 + "%",
          top = (y ?? 100) + "%";
        if (!days)
          return y !== null && (i === points.length - 1 || (data[i - 1] == null && data[i + 1] == null)) ? (
            <i key={i} style={{ left, top }} />
          ) : null;
        const date = days[i].date;
        const day = weekday.format(new Date(date + "T12:00:00Z"));
        const value = data[i] === null ? "—" : fmt(data[i]);
        return (
          <button
            key={date}
            type="button"
            className="path-point"
            data-selected={i === current}
            style={{ left }}
            aria-label={date + ", " + (y === null ? "no saved attendance" : value + " visits")}
            onMouseEnter={() => setSelected(i)}
            onMouseLeave={() => setSelected(null)}
            onClick={() => setSelected(i)}
            onFocus={() => setSelected(i)}
            onBlur={() => setSelected(null)}
          >
            {y !== null && <i style={{ top }} />}
            {i === current && (
              <span className="path-value" style={{ top }}>
                {value}
              </span>
            )}
            <span className="path-label">
              {day} <span>{Number(date.slice(-2))}</span>
            </span>
          </button>
        );
      })}
    </div>
  );
}
export function Contours() {
  return (
    <svg
      className="contours"
      preserveAspectRatio="none"
      viewBox="0 0 220 160"
      aria-hidden="true"
      fill="none"
      stroke="currentColor"
    >
      {Array.from({ length: 24 }, (_, i) => (
        <path key={i} transform={"translate(" + i * 10 + " 0)"} d="M58 -10 C-22 72 177 74 25 166" />
      ))}
    </svg>
  );
}
