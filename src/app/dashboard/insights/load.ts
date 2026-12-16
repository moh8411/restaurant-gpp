import "server-only";
import type { createClient } from "@/lib/supabase/server";
import { loadAttendanceGroups, readRows } from "../monthly-attendance/month-data";
import { companyReport, rangeForMonth, type Usage, type Purchase } from "./model";

type Client = Awaited<ReturnType<typeof createClient>>;
type Bill = { id: string; bill_date: string; currency: string; usd_to_iqd: number | null };
type RecordRow = { id: string; consumption_date: string; meal: string };
type Ingredient = { consumption_id: string; food_item_id: string; quantity: number };
type Line = { bill_id: string; food_item_id: string; stock_quantity: number; line_total: number | null };

// Keep filters below gateway URL limits, including for accounts with a long history.
async function batches<T>(ids: string[], load: (keys: string[]) => Promise<T[]>) {
  const out: T[] = [];
  for (let i = 0; i < ids.length; i += 160) {
    const jobs = [];
    for (let j = i; j < Math.min(i + 160, ids.length); j += 40) jobs.push(load(ids.slice(j, j + 40)));
    for (const result of await Promise.all(jobs)) out.push(...result);
  }
  return out;
}

export async function loadUsage(client: Client, first: string, end: string): Promise<Usage[]> {
  const headers = await readRows<RecordRow>((from, to) =>
    client
      .from("consumption_records")
      .select("id,consumption_date,meal")
      .is("voided_at", null)
      .gte("consumption_date", first)
      .lte("consumption_date", end)
      .order("id")
      .range(from, to),
  );
  const records = new Map(headers.map((r) => [r.id, r]));
  const items = await batches([...records.keys()], (ids) =>
    readRows<Ingredient>((from, to) =>
      client
        .from("consumption_items")
        .select("consumption_id,food_item_id,quantity")
        .in("consumption_id", ids)
        .order("id")
        .range(from, to),
    ),
  );
  return items.map((item) => {
    const r = records.get(item.consumption_id)!;
    return { date: r.consumption_date, meal: r.meal, food: item.food_item_id, units: Number(item.quantity) };
  });
}

async function prices(client: Client, end: string): Promise<Purchase[]> {
  const headers = await readRows<Bill>((from, to) =>
    client
      .from("purchase_bills")
      .select("id,bill_date,currency,usd_to_iqd")
      .is("voided_at", null)
      .lte("bill_date", end)
      .order("id")
      .range(from, to),
  );
  const bills = new Map(headers.map((b) => [b.id, b]));
  const items = await batches([...bills.keys()], (ids) =>
    readRows<Line>((from, to) =>
      client
        .from("purchase_items")
        .select("bill_id,food_item_id,stock_quantity,line_total")
        .in("bill_id", ids)
        .order("id")
        .range(from, to),
    ),
  );
  return items.map((item) => {
    const bill = bills.get(item.bill_id)!;
    const rate = bill.currency === "IQD" ? 1 : bill.currency === "USD" ? Number(bill.usd_to_iqd) : 0;
    return {
      date: bill.bill_date,
      food: item.food_item_id,
      units: Number(item.stock_quantity),
      iqd: rate > 0 && item.line_total !== null ? Number(item.line_total) * rate : null,
    };
  });
}

export async function loadStore(client: Client, first: string, end: string) {
  const [usage, purchases] = await Promise.all([
    loadUsage(client, first, end).catch(() => null),
    prices(client, end).catch(() => null),
  ]);
  return { usage, purchases };
}

export async function loadCompanies(client: Client, month: string, today: string) {
  const { previous, first, end } = rangeForMonth(month, today);
  const [attendance, store] = await Promise.all([
    loadAttendanceGroups(client, previous, end),
    loadStore(client, first, end),
  ]);
  return companyReport(month, today, attendance.source, attendance.companies, store);
}
