import { Suspense } from "react";
import { connection } from "next/server";
import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import InventoryUI, { type InventoryItem } from "./inventory-ui";

type Row = Record<string, unknown>;

function asObject(value: unknown): Row {
  return value !== null && typeof value === "object" && !Array.isArray(value)
    ? (value as Row)
    : {};
}

function readFirst(row: Row, keys: string[]): unknown {
  for (const key of keys) {
    const value = row[key];
    if (value !== undefined && value !== null) return value;
  }
  return undefined;
}

function readString(row: Row, keys: string[], fallback = ""): string {
  const value = readFirst(row, keys);
  return typeof value === "string" && value.trim() ? value.trim() : fallback;
}

function readNumber(row: Row, keys: string[]): number | null {
  const value = readFirst(row, keys);
  if (value === undefined || value === "") return null;
  const number = Number(value);
  return Number.isFinite(number) ? number : null;
}

function extractInventoryRows(data: unknown): Row[] {
  if (Array.isArray(data)) return data.map(asObject);
  const obj = asObject(data);
  for (const key of ["items", "inventory", "rows", "data"]) {
    if (Array.isArray(obj[key])) return (obj[key] as unknown[]).map(asObject);
  }
  return [];
}

function normalizeInventory(data: unknown, foodItems: Row[]): InventoryItem[] {
  const stockRows = extractInventoryRows(data);
  const stockById = new Map<string, Row>();

  for (const stock of stockRows) {
    const id = readString(stock, ["food_item_id", "item_id", "id"]);
    if (id) stockById.set(id, stock);
  }

  const foodById = new Map<string, Row>();
  for (const food of foodItems) {
    const id = readString(food, ["id", "food_item_id"]);
    if (id) foodById.set(id, food);
  }

  const ids = new Set([...stockById.keys(), ...foodById.keys()]);
  const result: InventoryItem[] = [];

  for (const id of ids) {
    const food = foodById.get(id) ?? {};
    const stock = stockById.get(id) ?? {};
    const info = { ...food, ...stock };

    const purchased = readNumber(stock, [
      "purchased", "purchased_qty", "total_purchased", "total_purchased_qty",
      "purchased_quantity", "quantity_purchased",
    ]) ?? 0;
    const consumed = readNumber(stock, [
      "consumed", "consumed_qty", "total_consumed", "total_consumed_qty",
      "consumed_quantity", "quantity_consumed",
    ]) ?? 0;
    const adjusted = readNumber(stock, [
      "adjusted", "adjusted_qty", "net_adjusted", "total_adjusted",
      "adjustment_qty", "adjustment_quantity", "net_adjustment",
    ]) ?? 0;
    const remaining = readNumber(stock, [
      "remaining", "remaining_qty", "remaining_quantity", "current_stock",
      "current_quantity", "stock", "stock_quantity", "balance", "quantity_on_hand",
    ]) ?? purchased - consumed + adjusted;

    const threshold = readNumber(info, [
      "low_stock_threshold", "minimum_stock", "min_stock", "reorder_level",
      "low_stock_limit", "minimum_quantity",
    ]);
    const activeField = readFirst(food, ["is_active", "active"]);
    result.push({
      id,
      name: readString(info, ["name_ar", "arabic_name", "name", "food_item_name", "item_name", "name_en"], "Unnamed item"),
      unit: readString(info, ["unit", "base_unit", "inventory_unit", "unit_name"], "unit"),
      purchased,
      consumed,
      adjusted,
      remaining,
      threshold,
      active: activeField === undefined ? true : activeField === true,
    });
  }

  return result.sort((a, b) => a.name.localeCompare(b.name, "ar"));
}

async function InventoryPreviewContent() {
  await connection();
  const supabase = await createClient();
  const { data: auth, error: authError } = await supabase.auth.getUser();
  if (authError || !auth.user) {
    return <p className="rounded-xl border border-red-200 bg-red-50 p-5 text-red-800">Please sign in first.</p>;
  }

  const [inventoryResult, foodsResult, profileResult] = await Promise.all([
    supabase.rpc("get_gpp_inventory"),
    supabase.from("food_items").select("*"),
    supabase.from("profiles").select("role,is_active").eq("id", auth.user.id).maybeSingle(),
  ]);

  if (inventoryResult.error) {
    console.error("Inventory RPC error:", inventoryResult.error.message);
    return (
      <div className="space-y-4 rounded-2xl border border-red-200 bg-white p-6">
        <h1 className="text-xl font-bold text-slate-900">Unable to load inventory</h1>
        <p className="text-sm text-slate-600">
          The preview uses your existing <code>get_gpp_inventory</code> RPC. Verify the function is available to your signed-in account.
        </p>
        <Link href="/dashboard/inventory" className="font-semibold text-emerald-700 underline">
          Return to existing Inventory
        </Link>
      </div>
    );
  }

  // Food-item metadata improves labels and thresholds. If direct reads are
  // blocked by RLS, stock rows from the existing RPC still display.
  const foods = foodsResult.error ? [] : ((foodsResult.data ?? []) as Row[]);
  const items = normalizeInventory(inventoryResult.data, foods);
  const role = profileResult.data?.role;
  const isAdmin = role === "super_admin" && profileResult.data?.is_active !== false;

  return <InventoryUI items={items} isAdmin={isAdmin} />;
}

export default function InventoryPreviewPage() {
  return (
    <Suspense fallback={<div className="animate-pulse rounded-2xl bg-white p-8 text-slate-500">Loading inventory...</div>}>
      <InventoryPreviewContent />
    </Suspense>
  );
}
