import type { Meal } from "@/app/dashboard/attendance/monthly/attendance-rules";

export type AttendanceRow = {
  attendance_date: string;
  meal: Meal;
  company_id: string;
  company_name: string;
  iraqi: number | null;
  pakistani: number | null;
};

const dateFormat = new Intl.DateTimeFormat("en-GB", {
  weekday: "short", day: "numeric", month: "short", year: "numeric", timeZone: "UTC",
});
const countFormat = new Intl.NumberFormat("en-US");

export function formatMealDate(date: string) {
  return dateFormat.format(new Date(date + "T12:00:00Z"));
}

export function formatAttendanceCount(value: number | null) {
  return value === null ? "—" : countFormat.format(value);
}

export function attendanceTotals(rows: AttendanceRow[]) {
  let iraqi: number | null = null;
  let pakistani: number | null = null;
  for (const row of rows) {
    if (row.iraqi !== null) iraqi = (iraqi ?? 0) + row.iraqi;
    if (row.pakistani !== null) pakistani = (pakistani ?? 0) + row.pakistani;
  }
  return { iraqi, pakistani };
}

export function MealAttendanceTable({
  titleId, descriptionId, rows, totals,
}: {
  titleId: string;
  descriptionId?: string;
  rows: AttendanceRow[];
  totals?: ReturnType<typeof attendanceTotals>;
}) {
  const numberCell = "px-2 py-2.5 text-end [overflow-wrap:anywhere] sm:px-4";
  return (
    <table aria-labelledby={titleId} aria-describedby={descriptionId} className="meal-ledger w-full table-fixed border-collapse text-sm tabular-nums">
      <colgroup><col className="w-[46%]" /><col className="w-[27%]" /><col className="w-[27%]" /></colgroup>
      <thead className="border-b border-slate-200 bg-slate-100 text-xs text-slate-700 sm:text-sm">
        <tr>
          <th scope="col" className="px-3 py-2.5 text-start sm:px-4">Company</th>
          <th scope="col" className={numberCell}>Iraqi</th>
          <th scope="col" className={numberCell}>Pakistani</th>
        </tr>
      </thead>
      <tbody className="divide-y divide-slate-200">
        {rows.length === 0 ? (
          <tr><td colSpan={3} className="px-3 py-5 text-sm text-slate-600 sm:px-5">No company attendance is available for this meal.</td></tr>
        ) : rows.map((row) => (
          <tr key={row.company_id}>
            <th scope="row" className="px-3 py-2.5 text-start font-semibold sm:px-4">
              <bdi className="[overflow-wrap:anywhere]">{row.company_name}</bdi>
              {(row.iraqi === null || row.pakistani === null) && (
                <span className="mt-1 block text-xs font-medium text-amber-800">
                  {row.iraqi === null && row.pakistani === null ? "Not recorded" : "Partially recorded"}
                </span>
              )}
            </th>
            <td className={numberCell}>{formatAttendanceCount(row.iraqi)}</td>
            <td className={numberCell}>{formatAttendanceCount(row.pakistani)}</td>
          </tr>
        ))}
      </tbody>
      {totals && (
        <tfoot className="border-t border-emerald-700 bg-emerald-50 font-bold text-emerald-950">
          <tr>
            <th scope="row" className="px-3 py-2.5 text-start sm:px-4">Recorded total</th>
            <td className={numberCell}>{formatAttendanceCount(totals.iraqi)}</td>
            <td className={numberCell}>{formatAttendanceCount(totals.pakistani)}</td>
          </tr>
        </tfoot>
      )}
    </table>
  );
}
