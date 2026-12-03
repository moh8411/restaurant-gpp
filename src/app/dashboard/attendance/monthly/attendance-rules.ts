export const meals = ["breakfast", "lunch", "dinner"] as const;
export type Meal = typeof meals[number];
export type CountChange = { company: string; iraqi?: number; pakistani?: number };

const baghdadDate = new Intl.DateTimeFormat("sv-SE", { timeZone: "Asia/Baghdad" });
const companyId = /^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i;

export function todayInBaghdad(now = new Date()) {
  return baghdadDate.format(now);
}

export function shiftDay(day: string, offset: number) {
  const date = new Date(day + "T12:00:00Z");
  date.setUTCDate(date.getUTCDate() + offset);
  return date.toISOString().slice(0, 10);
}

function isAttendanceDate(day: unknown): day is string {
  if (typeof day !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(day) || day < "2000-01-01") return false;
  const date = new Date(day + "T12:00:00Z");
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === day;
}

export function canEditMeal(day: string, meal: Meal, today: string) {
  return isAttendanceDate(day) && (day <= today || (meal === "breakfast" && day === shiftDay(today, 1)));
}

export function parseCountChanges(value: unknown): CountChange[] | null {
  if (!Array.isArray(value) || value.length === 0 || value.length > 1500) return null;
  const changes: CountChange[] = [];
  const seen = new Set<string>();

  for (const entry of value) {
    if (!entry || typeof entry !== "object") return null;
    const { company, iraqi, pakistani } = entry as Record<string, unknown>;
    if (typeof company !== "string" || !companyId.test(company) ||
      (iraqi === undefined && pakistani === undefined)) return null;
    const id = company.toLowerCase();
    if (seen.has(id)) return null;
    const validCount = (count: unknown): count is number | undefined =>
      count === undefined || (typeof count === "number" && Number.isSafeInteger(count) && count >= 0 && count <= 1000000);
    if (!validCount(iraqi) || !validCount(pakistani)) return null;
    changes.push({ company: id, iraqi, pakistani });
    seen.add(id);
  }

  return changes;
}
