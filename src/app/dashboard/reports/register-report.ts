import "server-only";

import { shiftCalendarDay } from "@/lib/calendar-date";
import { meals } from "../monthly-attendance/attendance-rules";
import type { AttendanceSource } from "../monthly-attendance/month-data";
import type { ReportsData } from "./reports-dashboard";

type Day = ReportsData["daily"][number];
type Company = ReportsData["companies"][number];

// The deployed function can return empty attendance fields. Only its
// non-attendance data is needed to complete the report.
type SourceReport = Pick<ReportsData, "consumption" | "food_purchases"> & {
  summary: Omit<ReportsData["summary"], "total_visits" | "iraqi_visits" | "pakistani_visits">;
  daily: Pick<Day, "date" | "spent_iqd" | "spent_usd" | "spent_iqd_equivalent">[];
};

export function isSourceReport(value: unknown): value is SourceReport {
  if (!value || typeof value !== "object" || Array.isArray(value)) return false;
  const report = value as Record<string, unknown>;
  if (!report.summary || typeof report.summary !== "object") return false;
  const summary = report.summary as Record<string, unknown>;
  return (
    typeof summary.bill_count === "number" &&
    typeof summary.consumption_count === "number" &&
    typeof summary.purchases_iqd === "string" &&
    typeof summary.purchases_usd === "string" &&
    typeof summary.total_iqd_equivalent === "string" &&
    Array.isArray(report.daily) &&
    Array.isArray(report.consumption) &&
    Array.isArray(report.food_purchases)
  );
}

// Attendance comes from the same register as editing and Excel. Keep the
// reporting function's spending, purchase and consumption fields unchanged.
export function withRegisterAttendance(
  report: SourceReport,
  source: AttendanceSource,
  from: string,
  to: string,
): ReportsData {
  const spending = new Map(report.daily.map((day) => [day.date, day]));
  const days = new Map<string, Day>();
  const companies = new Map<string, Company>();
  const names = new Map(source.companies.map((company) => [company.id, company.name]));
  const categories = new Map(source.categories.map((group) => [group.id, group.name.trim().toLowerCase()]));
  const summary = { ...report.summary, total_visits: 0, iraqi_visits: 0, pakistani_visits: 0 };

  for (let date = from; date <= to; date = shiftCalendarDay(date, 1)) {
    const amounts = spending.get(date);
    days.set(date, {
      date,
      breakfast: 0,
      lunch: 0,
      dinner: 0,
      total: 0,
      entry_count: 0,
      recorded_meals: [],
      spent_iqd: amounts?.spent_iqd ?? "0",
      spent_usd: amounts?.spent_usd ?? "0",
      spent_iqd_equivalent: amounts?.spent_iqd_equivalent ?? "0",
    });
  }

  // Past records still count after a group is disabled for new entries.
  for (const record of source.records) {
    const day = days.get(record.attendance_date);
    if (!day || record.head_count === null) continue;
    const meal = meals.find((name) => name === record.meal);
    const count = Number(record.head_count);
    const category = categories.get(record.category_id);
    const name = names.get(record.company_id);
    if (!meal || !Number.isSafeInteger(count) || count < 0 || !name || !category) {
      throw new Error("Invalid attendance record or missing company or category.");
    }
    const company = companies.get(record.company_id) ?? {
      company_id: record.company_id,
      name,
      byMeal: { breakfast: null, lunch: null, dinner: null },
      iraqi: 0,
      pakistani: 0,
      total: 0,
    };
    if (!day.recorded_meals.includes(meal)) day.recorded_meals.push(meal);
    day.entry_count++;
    day[meal] += count;
    day.total += count;
    company.total += count;
    company.byMeal[meal] = (company.byMeal[meal] ?? 0) + count;
    summary.total_visits += count;
    if (category === "iraqi") {
      summary.iraqi_visits += count;
      company.iraqi += count;
    } else if (category === "pakistani") {
      summary.pakistani_visits += count;
      company.pakistani += count;
    }
    companies.set(record.company_id, company);
  }
  return {
    ...report,
    summary,
    daily: [...days.values()],
    companies: [...companies.values()].sort((a, b) => b.total - a.total || a.name.localeCompare(b.name)),
  };
}
