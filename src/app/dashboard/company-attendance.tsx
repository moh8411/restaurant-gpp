"use client";
import { useState } from "react";
import { ArrowDown, ArrowUp, Columns3, Download, SlidersHorizontal } from "lucide-react";
import { formatDecimal as fmt } from "@/lib/format-numbers";
import { TableFocus } from "@/components/focus-table";
import { createAttendanceWorkbook } from "./monthly-attendance/export/workbook";
import type { ReportsData } from "./reports/reports-dashboard";

type Company = ReportsData["companies"][number];
const extra = (c: Company) => c.total - c.iraqi - c.pakistani;
const columns = [
  { name: "Breakfast", value: (c: Company) => c.byMeal.breakfast, meal: true },
  { name: "Lunch", value: (c: Company) => c.byMeal.lunch, meal: true },
  { name: "Dinner", value: (c: Company) => c.byMeal.dinner, meal: true },
  { name: "Iraqi", value: (c: Company) => c.iraqi, meal: false },
  { name: "Pakistani", value: (c: Company) => c.pakistani, meal: false },
  { name: "Other", value: extra, meal: false },
];
function sum(values: (number | null)[]) {
  return values.every((n) => n === null) ? null : values.reduce<number>((prev, n) => prev + (n ?? 0), 0);
}
function show(n: number | null) {
  return n === null ? "—" : fmt(n);
}
function initials(name: string) {
  const words = name.trim().split(/\s+/);
  return (words.length < 2 ? name.slice(0, 2) : words[0][0] + words.at(-1)![0]).toUpperCase();
}

export function CompanyAttendance({ companies, today }: { companies: Company[]; today: string }) {
  const [company, pick] = useState("");
  const [descending, sort] = useState(true);
  const [hidden, toggle] = useState<string[]>([]);
  const [menu, choose] = useState(false);
  const list = companies
    .filter((c) => !company || company === c.company_id)
    .sort((a, b) => (descending ? b.total - a.total : a.total - b.total));
  const available = columns.filter((col) => col.name !== "Other" || companies.some((c) => extra(c)));
  const visible = available.filter((col) => !hidden.includes(col.name));
  const total = list.reduce((n, c) => n + c.total, 0);
  const subtotal = visible.map((col) => sum(list.map(col.value)));
  const percent = (n: number) => (total ? ((100 * n) / total).toFixed(1) + "%" : "—");
  function download() {
    const bytes = createAttendanceWorkbook(
      ["Company", ...visible.map((c) => c.name), "Visits", "Share"],
      [
        ...list.map((c) => [
          c.name,
          ...visible.map((col) => col.value(c)),
          c.total,
          total ? percent(c.total) : null,
        ]),
        ["Total visits", ...subtotal, total, total ? "100%" : null],
      ],
      "Company Reports",
    );
    const url = URL.createObjectURL(
      new Blob([new Uint8Array(bytes)], {
        type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      }),
    );
    const a = document.createElement("a");
    a.href = url;
    a.download = "Attendance-" + today + ".xlsx";
    a.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 30000);
  }
  return (
    <section className="work-panel company-matrix" data-focus-area="" aria-label="Attendance by company">
      <header className="matrix-tools">
        <h2>Attendance by company</h2>
        <span>
          {list.length} {list.length === 1 ? "company" : "companies"}
        </span>
        <div>
          <label className="work-button">
            <SlidersHorizontal size={15} />
            <select aria-label="Filter companies" value={company} onChange={(e) => pick(e.target.value)}>
              <option value="">All companies</option>
              {companies.map((c) => (
                <option key={c.company_id} value={c.company_id}>
                  {c.name}
                </option>
              ))}
            </select>
          </label>
          <button
            type="button"
            className="work-button"
            disabled={!list.length}
            onClick={download}
            aria-label="Export company attendance"
            title="Export to Excel"
          >
            <Download size={16} />
            <span>Export</span>
          </button>
          <div
            className="columns-menu"
            onBlur={(e) => {
              if (!e.currentTarget.contains(e.relatedTarget)) choose(false);
            }}
            onKeyDown={(e) => {
              if (e.key === "Escape" && menu) {
                e.preventDefault();
                e.currentTarget.querySelector("button")?.focus();
                choose(false);
              }
            }}
          >
            <button
              type="button"
              className="work-button"
              title="Choose columns"
              aria-label="Choose columns"
              aria-expanded={menu}
              onClick={() => choose(!menu)}
            >
              <Columns3 size={16} />
            </button>
            {menu && (
              <div role="group" aria-label="Visible columns">
                {available.map((col) => (
                  <label key={col.name}>
                    <input
                      type="checkbox"
                      checked={!hidden.includes(col.name)}
                      onChange={(e) =>
                        toggle(
                          e.target.checked ? hidden.filter((v) => v !== col.name) : [...hidden, col.name],
                        )
                      }
                    />
                    {col.name}
                  </label>
                ))}
              </div>
            )}
          </div>
          <TableFocus iconOnly />
        </div>
      </header>
      {list.length ? (
        <div className="matrix-wrap" role="region" aria-label="Company counts" tabIndex={0}>
          <table>
            <thead>
              <tr>
                <th scope="col">Company</th>
                {visible.map((col) => (
                  <th key={col.name} data-meal={col.meal} scope="col">
                    {col.name}
                  </th>
                ))}
                <th scope="col" aria-sort={descending ? "descending" : "ascending"}>
                  <button type="button" onClick={() => sort(!descending)}>
                    Visits {descending ? <ArrowDown size={14} /> : <ArrowUp size={14} />}
                  </button>
                </th>
                <th scope="col" className="share-cell">
                  Share
                </th>
              </tr>
            </thead>
            <tbody>
              {list.map((c) => (
                <tr key={c.company_id}>
                  <th scope="row">
                    <div>
                      <span aria-hidden="true">{initials(c.name)}</span>
                      <bdi>{c.name}</bdi>
                    </div>
                  </th>
                  {visible.map((col) => (
                    <td key={col.name} data-meal={col.meal}>
                      {show(col.value(c))}
                    </td>
                  ))}
                  <td>
                    <b>{fmt(c.total)}</b>
                  </td>
                  <td className="share-cell" title={percent(c.total)}>
                    <div>
                      <i style={{ width: (total ? (c.total * 100) / total : 0) + "%" }} />
                    </div>
                    <span className="sr-only">{percent(c.total)}</span>
                  </td>
                </tr>
              ))}
            </tbody>
            <tfoot>
              <tr>
                <th scope="row">Total visits</th>
                {visible.map((col, i) => (
                  <td key={col.name} data-meal={col.meal}>
                    {show(subtotal[i])}
                  </td>
                ))}
                <td>
                  <b>{fmt(total)}</b>
                </td>
                <td className="share-cell">{total ? "100%" : "—"}</td>
              </tr>
            </tfoot>
          </table>
        </div>
      ) : (
        <p className="empty-note">No company attendance saved today.</p>
      )}
    </section>
  );
}
