
import { Suspense } from "react";
import { connection } from "next/server";

import { createClient } from "@/lib/supabase/server";
import { requireSuperAdmin } from "@/lib/auth/require-super-admin";

import FoodItemManager, {
  type FoodItem,
} from "./food-item-manager";

async function FoodItemsContent() {
  // Read private data only during an actual request.
  await connection();

  // Prevent Members from opening this page.
  await requireSuperAdmin();

  const supabase = await createClient();

const { data, error } = await supabase
  .from("food_items")
  .select(
    "id, name_ar, stock_unit, default_purchase_unit, default_units_to_stock_unit, low_stock_threshold, is_active, created_at"
  )
  .order("name_ar", { ascending: true });

  if (error) {
    console.error("Load food items:", error.message);

    return (
      <div className="rounded-2xl border border-red-200 bg-red-50 p-5 text-sm text-red-700">
        Unable to load food items.
        Check the Supabase connection and database migration.
      </div>
    );
  }

  return (
    <FoodItemManager
      items={(data ?? []) as FoodItem[]}
    />
  );
}

function FoodItemsLoading() {
  return (
    <div className="space-y-4">
      <div className="h-10 w-52 animate-pulse rounded-xl bg-slate-200" />
      <div className="h-28 animate-pulse rounded-2xl bg-slate-100" />
      <div className="h-64 animate-pulse rounded-2xl bg-slate-100" />
    </div>
  );
}

export default function FoodItemsPage() {
  return (
    <Suspense fallback={<FoodItemsLoading />}>
      <FoodItemsContent />
    </Suspense>
  );
}
