
import { Suspense } from "react";
import { connection } from "next/server";

import { createClient } from "@/lib/supabase/server";

import PurchaseManager, {
  type FoodChoice,
  type BillHistory,
} from "./purchase-manager";

function todayInBaghdad() {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: "Asia/Baghdad",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(new Date());

  const part = (name: string) =>
    parts.find((p) => p.type === name)?.value ?? "";

  return `${part("year")}-${part("month")}-${part("day")}`;
}

async function PurchasesContent() {
  // Required for private request-time data.
  await connection();

  const supabase = await createClient();

  // Load food items and recent bills.
  const [foodsResult, billsResult] = await Promise.all([
    supabase
      .from("food_items")
      .select("id, name_ar, stock_unit, default_purchase_unit, default_units_to_stock_unit, is_active")
      .order("name_ar"),

    supabase
      .from("purchase_bills")
      .select("id, bill_date, supplier_name, currency, usd_to_iqd, created_at")
      .is("voided_at", null)
      .order("created_at", { ascending: false })
      .limit(20),
  ]);

  if (foodsResult.error || billsResult.error) {
    console.error(
      "Purchases loading error:",
      foodsResult.error?.message,
      billsResult.error?.message
    );

    return (
      <div className="rounded-2xl border border-red-200 bg-red-50 p-5 text-sm text-red-700">
        Unable to load purchases. Check the Supabase
        connection and database permissions.
      </div>
    );
  }

  const foods = foodsResult.data ?? [];
  const bills = billsResult.data ?? [];

  // Load items belonging to visible bills.
  let purchaseLines: {
    id: string;
    bill_id: string;
    food_item_id: string;
    quantity: number;
    purchase_unit: string;
    stock_quantity: number;
    line_total: number;
  }[] = [];

  if (bills.length > 0) {
    const { data, error } = await supabase
      .from("purchase_items")
      .select("id, bill_id, food_item_id, quantity, purchase_unit, stock_quantity, line_total")
      .in(
        "bill_id",
        bills.map((bill) => bill.id)
      );

    if (error) {
      console.error(
        "Purchase lines loading error:",
        error.message
      );

      return (
        <div className="rounded-2xl border border-red-200 bg-red-50 p-5 text-sm text-red-700">
          Unable to load purchase bill items.
        </div>
      );
    }

    purchaseLines = data ?? [];
  }

  const foodById = new Map(
    foods.map((food) => [food.id, food])
  );

  const history: BillHistory[] = bills.map((bill) => {
    const items = purchaseLines
      .filter((line) => line.bill_id === bill.id)
      .map((line) => {
        const food = foodById.get(line.food_item_id);

        return {
          id: line.id,
          name_ar: food?.name_ar ?? "Unknown item",
          quantity: Number(line.quantity),
          purchase_unit: line.purchase_unit,
          stock_quantity: Number(line.stock_quantity),
          stock_unit: food?.stock_unit ?? "",
          line_total: Number(line.line_total),
        };
      });

    return {
      id: bill.id,
      bill_date: bill.bill_date,
      supplier_name: bill.supplier_name,
      currency: bill.currency,
      usd_to_iqd:
        bill.usd_to_iqd === null
          ? null
          : Number(bill.usd_to_iqd),
      total: items.reduce(
        (sum, item) => sum + item.line_total,
        0
      ),
      items,
    };
  });

  return (
    <PurchaseManager
      foods={foods as FoodChoice[]}
      bills={history}
      today={todayInBaghdad()}
    />
  );
}

function PurchasesLoading() {
  return (
    <div className="space-y-4">
      <div className="h-10 w-52 animate-pulse rounded-xl bg-slate-200" />
      <div className="h-32 animate-pulse rounded-2xl bg-slate-100" />
      <div className="h-64 animate-pulse rounded-2xl bg-slate-100" />
    </div>
  );
}

export default function PurchasesPage() {
  return (
    <Suspense fallback={<PurchasesLoading />}>
      <PurchasesContent />
    </Suspense>
  );
}
