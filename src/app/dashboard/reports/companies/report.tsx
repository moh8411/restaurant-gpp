"use client";

import Link from "next/link";
import { Download, Printer } from "lucide-react";
import { PageHeading } from "@/components/page-heading";
import { mealLabels } from "../../monthly-attendance/attendance-rules";
import { createAttendanceWorkbook } from "../../monthly-attendance/export/workbook";
import type { MonthlyReport } from "../../insights/model";
import { percent } from "../../insights/panels";

const fmt = (n: number | null) => (n === null ? "—" : n.toLocaleString("en-US"));
export function CompaniesReport({
  data,
  today,
  company,
}: {
  data: MonthlyReport;
  today: string;
  company?: string;
}) {
  const { month, range, columns } = data;
  const selected = data.rows.find((r) => r.id === company);
  const rows = selected ? [selected] : data.rows;
  const groups = columns.map((c) => c.name);
  const current = range.first + " – " + range.end;
  const previous = range.previous + " – " + range.priorEnd;
  function download() {
    const headers = [
      "Company",
      "Period",
      "Meal",
      ...groups,
      "Visits",
      "Previous period",
      "Previous visits",
      "Change (%)",
      "Visits priced",
      "Estimated IQD",
    ];
    const contents = rows.flatMap((r) => [
      ...r.meals.map((m) => [r.name, current, mealLabels[m.meal], ...m.cells, m.total]),
      [
        r.name,
        current,
        "Total",
        ...groups.map((_, i) => sumGroup(r, i)),
        r.total,
        previous,
        r.previous,
        r.change === null ? null : Number(r.change.toFixed(2)),
        r.priced,
        r.cost,
      ],
    ]);
    const bytes = createAttendanceWorkbook(headers, contents, "Company Reports");
    const file = new Blob([new Uint8Array(bytes)], {
      type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    });
    const link = document.createElement("a");
    link.href = URL.createObjectURL(file);
    link.download = "company-report-" + month + ".xlsx";
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 5000);
  }
  return (
    <div className="operations-page company-report">
      <PageHeading
        title="Company reports"
        description={current}
        actions={
          <>
            <Link className="work-button" href="/dashboard/reports">
              All reports
            </Link>
            <button className="work-button" disabled={!rows.length} onClick={() => window.print()}>
              <Printer size={16} /> Print / PDF
            </button>
            <button className="work-button work-primary" disabled={!rows.length} onClick={download}>
              <Download size={16} /> Excel
            </button>
          </>
        }
      />
      <form
        className="work-panel insight-tools"
        key={month + company}
        action="/dashboard/reports/companies"
        method="get"
      >
        <label>
          Month{" "}
          <input
            type="month"
            name="month"
            required
            defaultValue={month}
            min="2000-01"
            max={today.slice(0, 7)}
          />
        </label>
        <label>
          Company{" "}
          <select name="company" defaultValue={selected?.id ?? ""}>
            <option value="">All companies</option>
            {data.rows.map((row) => (
              <option key={row.id} value={row.id}>
                {row.name}
              </option>
            ))}
          </select>
        </label>
        <button className="work-button work-primary" type="submit">
          Apply
        </button>
      </form>
      <div className="report-guide">
        <strong>
          Comparing {current} with {previous}
        </strong>
        <p>
          Recorded visits include partial entries. A dash means no entry or no valid comparison. Food costs
          are shared by each company’s attendance at each fully priced, complete meal. “Priced” shows the
          visits covered.
        </p>
        {!data.available && <p role="alert">Cost data is unavailable. Attendance remains visible.</p>}
      </div>
      {!rows.length && <p className="work-panel p-4">No counts in either period.</p>}
      {rows.map((r) => (
        <section className="work-panel company-statement" key={r.id}>
          <header>
            <h2>
              <bdi>{r.name}</bdi>
            </h2>
            <strong>{fmt(r.total)} visits</strong>
          </header>
          <div className="insight-scroll" tabIndex={0} role="region" aria-label={r.name + " meal details"}>
            <table className="insight-table">
              <thead>
                <tr>
                  <th>Meal</th>
                  {columns.map((g) => (
                    <th key={g.id}>
                      <bdi>{g.name}</bdi>
                    </th>
                  ))}
                  <th>Visits</th>
                </tr>
              </thead>
              <tbody>
                {r.meals.map((m) => (
                  <tr key={m.meal}>
                    <th scope="row">{mealLabels[m.meal]}</th>
                    {columns.map((g, i) => (
                      <td key={g.id}>{fmt(m.cells[i])}</td>
                    ))}
                    <td>{fmt(m.total)}</td>
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <tr>
                  <th>Total</th>
                  {columns.map((g, i) => (
                    <td key={g.id}>{fmt(sumGroup(r, i))}</td>
                  ))}
                  <td>{fmt(r.total)}</td>
                </tr>
              </tfoot>
            </table>
          </div>
          <footer>
            <span>
              Previous <strong>{fmt(r.previous)}</strong>
            </span>
            <span>
              Change{" "}
              <strong className="trend" data-way={Math.sign(r.change ?? 0)}>
                {percent(r.change)}
              </strong>
            </span>
            <span>
              Priced{" "}
              <strong>
                {fmt(r.priced)} / {fmt(r.total)}
              </strong>
            </span>
            <span>
              Estimated cost <strong>{fmt(r.cost)} IQD</strong>
            </span>
          </footer>
        </section>
      ))}
    </div>
  );
}

function sumGroup(row: MonthlyReport["rows"][number], i: number) {
  const counts = row.meals.map((m) => m.cells[i]).filter((c) => c !== null);
  return counts.length ? counts.reduce((sum, n) => sum + n, 0) : null;
}
