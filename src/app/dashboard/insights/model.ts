import { shiftCalendarDay } from "@/lib/calendar-date";
import { meals, type Meal } from "../monthly-attendance/attendance-rules";
import type { AttendanceSource } from "../monthly-attendance/month-data";

export type Group = { id: string; groups: { id: string }[] };
export type Purchase = { date: string; food: string; units: number; iqd: number | null };
export type Usage = { date: string; meal: string; food: string; units: number };
export type Store = { purchases: Purchase[] | null; usage: Usage[] | null };
export type Stock = {
  food_item_id: string;
  name_ar: string;
  stock_unit: string;
  remaining: number | string;
  low_stock_threshold: number | string;
  is_active: boolean;
  is_low_stock: boolean;
};

export function rangeForMonth(month: string, today: string) {
  const first = month + "-01";
  const previousEnd = shiftCalendarDay(first, -1);
  const previous = previousEnd.slice(0, 7) + "-01";
  const [year, m] = month.split("-").map(Number);
  const last = new Date(Date.UTC(year, m, 0)).toISOString().slice(0, 10);
  const end = last > today ? today : last;
  const priorEnd = end === last ? previousEnd : [previousEnd, previous.slice(0, 8) + end.slice(-2)].sort()[0];
  return { first, end, previous, priorEnd };
}

type Bucket = {
  date: string;
  meal: Meal;
  counts: AttendanceSource["records"];
  total: number;
  complete: boolean;
  usage: Map<string, number>;
  cost: number | null;
  unpriced: number;
};

// Build the ingredient price as of each service date. A missing rate or
// quantity prevents a partial amount from being shown as a complete cost.
export function services(source: AttendanceSource, groups: Group[], store: Store, from: string, to: string) {
  const expected = new Set(groups.flatMap((c) => c.groups.map((g) => c.id + "/" + g.id)));
  const buckets = new Map<string, Bucket>();
  for (let date = from; date <= to; date = shiftCalendarDay(date, 1)) {
    for (const meal of meals)
      buckets.set(date + meal, {
        date,
        meal,
        counts: [],
        total: 0,
        complete: false,
        usage: new Map(),
        cost: null,
        unpriced: 0,
      });
  }
  for (const count of source.records) {
    const bucket = buckets.get(count.attendance_date + count.meal);
    if (bucket && count.head_count !== null) {
      bucket.counts.push(count);
      bucket.total += Number(count.head_count);
    }
  }
  for (const line of store.usage ?? []) {
    const b = buckets.get(line.date + line.meal);
    if (b) b.usage.set(line.food, (b.usage.get(line.food) ?? 0) + line.units);
  }
  const purchases = [...(store.purchases ?? [])].sort((a, b) => a.date.localeCompare(b.date));
  const running = new Map<string, { units: number; iqd: number; valid: boolean }>();
  let index = 0;
  for (const bucket of buckets.values()) {
    const recorded = new Set(bucket.counts.map((c) => c.company_id + "/" + c.category_id));
    bucket.complete = expected.size > 0 && [...expected].every((key) => recorded.has(key));
    while (index < purchases.length && purchases[index].date <= bucket.date) {
      const line = purchases[index++];
      const sum = running.get(line.food) ?? { units: 0, iqd: 0, valid: true };
      sum.valid &&= line.iqd !== null && Number.isFinite(line.iqd) && line.iqd >= 0 && line.units > 0;
      sum.units += line.units;
      sum.iqd += line.iqd ?? 0;
      running.set(line.food, sum);
    }
    let cost = 0;
    for (const [food, used] of bucket.usage) {
      const price = running.get(food);
      if (!price?.valid || !(used > 0)) bucket.unpriced++;
      else cost += (used * price.iqd) / price.units;
    }
    if (bucket.usage.size && !bucket.unpriced && Number.isFinite(cost)) bucket.cost = cost;
  }
  return [...buckets.values()];
}

export const pct = (current: number | null, previous: number | null) =>
  current === null || previous === null || previous <= 0 ? null : (current / previous - 1) * 100;

export function dailyInsights(today: string, source: AttendanceSource, groups: Group[], store: Store) {
  const all = services(source, groups, store, shiftCalendarDay(today, -7), today);
  const yesterday = shiftCalendarDay(today, -1);
  const anomalies: { food: string; meal: Meal; change: number }[] = [];
  const totals = new Map<string, number>();
  const rows = meals.map((meal) => {
    const day = all.find((s) => s.meal === meal && s.date === today)!;
    const prior = all.find((s) => s.meal === meal && s.date === yesterday)!;
    for (const c of day.counts)
      totals.set(c.company_id, (totals.get(c.company_id) ?? 0) + Number(c.head_count));
    const history = all.filter((s) => s.meal === meal && s.complete && s.date < today);
    if (day.complete && day.total > 0) {
      for (const [food, units] of day.usage) {
        const baseline = history.filter((s) => s.total > 0 && s.usage.has(food));
        if (baseline.length < 3) continue;
        const mean = baseline.reduce((n, s) => n + s.usage.get(food)! / s.total, 0) / baseline.length;
        const change = pct(units / day.total, mean);
        if (change !== null && change >= 50) anomalies.push({ food, meal, change });
      }
    }
    const sample = all.filter((s) => s.meal === meal && s.complete && s.date > shiftCalendarDay(today, -7));
    return {
      meal,
      today: day.counts.length ? day.total : null,
      complete: day.complete,
      yesterday: prior.counts.length ? prior.total : null,
      change: day.complete && prior.complete ? pct(day.total, prior.total) : null,
      yesterdayComplete: prior.complete,
      forecast: sample.length ? Math.round(sample.reduce((n, s) => n + s.total, 0) / sample.length) : null,
      days: sample.length,
      cost: day.cost,
      perVisit: day.cost !== null && day.complete && day.total > 0 ? day.cost / day.total : null,
      reason:
        !store.usage || !store.purchases
          ? "Data unavailable"
          : day.unpriced
            ? "Missing price"
            : !day.usage.size
              ? "No usage"
              : "",
    };
  });
  const top = [...totals].sort((a, b) => b[1] - a[1])[0];
  const leader =
    top && top[1] > 0
      ? { name: source.companies.find((c) => c.id === top[0])?.name ?? "Unknown", visits: top[1] }
      : null;
  const priced = rows.filter((r) => r.perVisit !== null);
  const perVisit = priced.length
    ? priced.reduce((n, r) => n + r.cost!, 0) / priced.reduce((n, r) => n + r.today!, 0)
    : null;
  const forecast = rows.every((r) => r.forecast !== null) ? rows.reduce((n, r) => n + r.forecast!, 0) : null;
  return { rows, leader, forecast, perVisit, priced: priced.length, anomalies };
}
export type Daily = ReturnType<typeof dailyInsights>;

export function planStock(stock: Stock[], usage: Usage[], today: string) {
  const first = shiftCalendarDay(today, -7);
  const totals = new Map<string, number>();
  const days = new Set<string>();
  for (const row of usage)
    if (row.date >= first && row.date < today) {
      days.add(row.date);
      totals.set(row.food, (totals.get(row.food) ?? 0) + row.units);
    }
  const items = stock
    .filter((item) => item.is_active)
    .map((item) => {
      const rate = (totals.get(item.food_item_id) ?? 0) / 7;
      const balance = Number(item.remaining);
      return {
        id: item.food_item_id,
        name: item.name_ar,
        unit: item.stock_unit,
        threshold: Number(item.low_stock_threshold),
        rate,
        balance,
        days: balance <= 0 ? 0 : rate > 0 ? balance / rate : null,
      };
    })
    .sort((a, b) => (a.days ?? Infinity) - (b.days ?? Infinity) || a.name.localeCompare(b.name));
  return { days: days.size, items };
}
export type Plan = ReturnType<typeof planStock>;
export function toBuy(item: Plan["items"][number], horizon: number) {
  const scale = item.unit === "pcs" ? 1 : 1000;
  const target = Math.max(item.threshold, item.rate * horizon);
  return Math.ceil(Math.max(0, target - item.balance) * scale - 1e-8) / scale;
}

export function companyReport(
  month: string,
  today: string,
  source: AttendanceSource,
  groups: Group[],
  store: Store,
) {
  const range = rangeForMonth(month, today);
  const all = services(source, groups, store, range.previous, range.end);
  const companies = new Map(source.companies.map((c) => [c.id, c.name]));
  const categories = new Map(source.categories.map((g) => [g.id, g.name]));
  const report = new Map<
    string,
    {
      id: string;
      name: string;
      previous: number | null;
      total: number | null;
      cost: number;
      priced: number;
      counts: Record<Meal, Map<string, number>>;
    }
  >();
  const used = new Set<string>();
  for (const b of all) {
    if (b.date > range.priorEnd && b.date < range.first) continue;
    for (const c of b.counts) {
      const id = c.company_id;
      if (!report.has(id))
        report.set(id, {
          id,
          name: companies.get(id) ?? id,
          previous: null,
          total: null,
          cost: 0,
          priced: 0,
          counts: { breakfast: new Map(), lunch: new Map(), dinner: new Map() },
        });
      const row = report.get(id)!;
      const count = Number(c.head_count);
      if (b.date < range.first) {
        row.previous = (row.previous ?? 0) + count;
        continue;
      }
      used.add(c.category_id);
      row.total = (row.total ?? 0) + count;
      const byGroup = row.counts[b.meal];
      byGroup.set(c.category_id, (byGroup.get(c.category_id) ?? 0) + count);
      if (b.complete && b.cost !== null && b.total > 0) {
        row.cost += (b.cost * count) / b.total;
        row.priced += count;
      }
    }
  }
  const columns = [...used]
    .map((id) => ({ id, name: categories.get(id) ?? id }))
    .sort((a, b) => a.name.localeCompare(b.name));
  const rows = [...report.values()]
    .map((r) => ({
      id: r.id,
      name: r.name,
      total: r.total,
      previous: r.previous,
      change: pct(r.total, r.previous),
      cost: r.priced ? Math.round(r.cost) : null,
      priced: r.priced,
      meals: meals.map((meal) => {
        const cells = columns.map((c) => r.counts[meal].get(c.id) ?? null);
        return {
          meal,
          cells,
          total: r.counts[meal].size ? [...r.counts[meal].values()].reduce((a, b) => a + b, 0) : null,
        };
      }),
    }))
    .sort((a, b) => (b.total ?? -1) - (a.total ?? -1) || a.name.localeCompare(b.name));
  return { month, range, columns, rows, available: !!store.usage && !!store.purchases };
}
export type MonthlyReport = ReturnType<typeof companyReport>;
