import type { Daily, Stock } from "./model";
import { monthlyAttendanceHref, mealLabels } from "../monthly-attendance/attendance-rules";

export type Alert = { key: string; text: string; href: string; label: string };
export function alertsFor(
  today: string,
  data: Daily,
  stock: Stock[],
  reported: number | null,
  revisions: { service_date: string; staff: string | null }[],
) {
  const alerts: Alert[] = [];
  const attendance = data.rows.reduce((n, row) => n + (row.today ?? 0), 0);
  for (const row of data.rows)
    if (!row.complete)
      alerts.push({
        key: row.meal,
        label: "Attendance",
        text: mealLabels[row.meal] + " · " + (row.today === null ? "No counts yet" : "Incomplete counts"),
        href: monthlyAttendanceHref(today, row.meal),
      });
  if (reported !== null && reported !== attendance)
    alerts.push({
      key: "report",
      label: "Reporting mismatch",
      text:
        "Register " + attendance + " · Original report " + reported + ". The dashboard uses the register.",
      href: "/dashboard/reports?from=" + today + "&to=" + today,
    });
  const inventory = (id: string) => "/dashboard/inventory?item=" + encodeURIComponent(id);
  for (const a of data.anomalies)
    alerts.push({
      key: a.food + a.meal,
      label: "Check usage per visit",
      text:
        (stock.find((i) => i.food_item_id === a.food)?.name_ar ?? "Ingredient") +
        " · " +
        mealLabels[a.meal] +
        " +" +
        a.change.toFixed(0) +
        "% vs. recent average",
      href: "/dashboard/consumption",
    });
  for (const item of stock.filter((i) => i.is_active && (i.is_low_stock || Number(i.remaining) <= 0)))
    alerts.push({
      key: item.food_item_id,
      label: Number(item.remaining) <= 0 ? "Out of stock" : "Low stock",
      text: item.name_ar + " · " + item.remaining + " " + item.stock_unit,
      href: inventory(item.food_item_id),
    });
  for (const [i, r] of revisions.entries())
    alerts.push({
      key: "edit" + i,
      label: "Past record changed",
      text: r.service_date + " · " + (r.staff ?? "System"),
      href: "/dashboard/monthly-attendance?month=" + r.service_date.slice(0, 7),
    });
  return alerts;
}
