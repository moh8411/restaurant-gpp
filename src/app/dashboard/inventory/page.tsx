
import { Suspense } from "react";
import { connection } from "next/server";
import { redirect } from "next/navigation";

import { createClient } from "@/lib/supabase/server";

import InventoryManager, {
  type InventoryItem,
  type InventoryAdjustment,
} from "./inventory-manager";

async function InventoryContent() {
  // Required because inventory and authentication
  // depend on the incoming request.
  await connection();

  const supabase = await createClient();

  // 1. Verify the signed-in user.
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    redirect("/login");
  }

  // 2. Get profile and inventory balances.
  const [profileResult, inventoryResult] =
    await Promise.all([
      supabase
        .from("profiles")
        .select("role, is_active")
        .eq("id", user.id)
        .maybeSingle(),

      supabase.rpc("get_gpp_inventory"),
    ]);

  if (
    profileResult.error ||
    !profileResult.data?.is_active
  ) {
    redirect("/login");
  }

  const role = profileResult.data.role;

  if (
    role !== "super_admin" &&
    role !== "member"
  ) {
    redirect("/login");
  }

  if (inventoryResult.error) {
    console.error(
      "Inventory load error:",
      inventoryResult.error.message
    );

    return (
      <div className="rounded-2xl border border-red-200 bg-red-50 p-5 text-sm text-red-700">
        Unable to load inventory.
        Check the Step 9 Supabase SQL functions.
      </div>
    );
  }

  // 3. Convert database values to our UI format.
  // PostgreSQL numeric values are explicitly
  // converted for display in JavaScript.
  const rawInventory: unknown =
    inventoryResult.data ?? [];

  if (!Array.isArray(rawInventory)) {
    return (
      <div className="rounded-2xl bg-red-50 p-5 text-sm text-red-700">
        Invalid inventory response from Supabase.
      </div>
    );
  }

  const items: InventoryItem[] = rawInventory.map(
    (entry: unknown) => {
      const row =
        entry && typeof entry === "object"
          ? (entry as Record<string, unknown>)
          : {};

      return {
        food_item_id: String(
          row.food_item_id ?? ""
        ),
        name_ar: String(row.name_ar ?? ""),
        stock_unit: String(row.stock_unit ?? ""),
        low_stock_threshold: Number(
          row.low_stock_threshold ?? 0
        ),
        is_active: row.is_active === true,
        purchased: Number(row.purchased ?? 0),
        consumed: Number(row.consumed ?? 0),
        adjusted: Number(row.adjusted ?? 0),
        remaining: Number(row.remaining ?? 0),
        is_low_stock: row.is_low_stock === true,
      };
    }
  );

  // 4. Only administrators can see corrections.
  const isAdmin = role === "super_admin";

  let adjustments: InventoryAdjustment[] = [];

  if (isAdmin) {
    const { data, error } = await supabase
      .from("inventory_adjustments")
      .select(
        "id, food_item_id, quantity_change, reason, created_at"
      )
      .is("system_event_kind", null)
      .order("created_at", { ascending: false })
      .limit(20);

    if (error) {
      console.error(
        "Adjustment history error:",
        error.message
      );

      return (
        <div className="rounded-2xl bg-red-50 p-5 text-sm text-red-700">
          Unable to load inventory adjustment history.
        </div>
      );
    }

    adjustments = (data ?? []).map((row) => ({
      id: row.id,
      food_item_id: row.food_item_id,
      quantity_change: Number(
        row.quantity_change
      ),
      reason: row.reason,
      created_at: row.created_at,
    }));
  }

  // 5. Show the inventory dashboard.
  return (
    <InventoryManager
      items={items}
      adjustments={adjustments}
      isAdmin={isAdmin}
    />
  );
}

function InventoryLoading() {
  return (
    <div className="space-y-5">
      <div className="h-9 w-60 animate-pulse rounded-xl bg-slate-200" />

      <div className="grid grid-cols-3 gap-3">
        {[1, 2, 3].map((number) => (
          <div
            key={number}
            className="h-28 animate-pulse rounded-2xl bg-slate-100"
          />
        ))}
      </div>

      <div className="h-60 animate-pulse rounded-2xl bg-slate-100" />
    </div>
  );
}

export default function InventoryPage() {
  return (
    <Suspense fallback={<InventoryLoading />}>
      <InventoryContent />
    </Suspense>
  );
}
