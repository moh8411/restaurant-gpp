
import { planStock } from "../insights/model";
import { loadUsage } from "../insights/load";
import { todayInBaghdad, shiftCalendarDay } from "@/lib/calendar-date";
import { Suspense } from "react";
import { connection } from "next/server";
import { redirect } from "next/navigation";

import { createClient } from "@/lib/supabase/server";

import InventoryManager, {
  type InventoryItem,
  type InventoryAdjustment,
} from "./inventory-manager";
import styles from "./inventory.module.css";

type InventoryPageProps = {
  searchParams: Promise<{ status?: string | string[]; item?: string | string[] }>;
};

async function InventoryContent({ searchParams }: InventoryPageProps) {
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
      <div className={styles.notice} role="alert">
        <h1>Unable to load inventory</h1>
        <p>Check the Step 9 Supabase SQL functions.</p>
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
      <div className={styles.notice} role="alert">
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
        <div className={styles.notice} role="alert">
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
  const today = todayInBaghdad();
  const usage = isAdmin ? await loadUsage(supabase,shiftCalendarDay(today,-7),today).catch(()=>null) : null;
  const { status, item } = await searchParams;
  const initialFilter = status === "attention" ? "attention" : "all";
  const initialItemId = typeof item === "string" && item ? item : undefined;

  return (
    <InventoryManager
      key={`${initialFilter}:${initialItemId ?? ""}`}
      plan={usage ? planStock(items,usage,today) : null}
      items={items}
      adjustments={adjustments}
      isAdmin={isAdmin}
      initialFilter={initialFilter}
      initialItemId={initialItemId}
    />
  );
}

function InventoryLoading() {
  return (
    <p className="work-panel p-4" role="status">Loading inventory…</p>
  );
}

export default function InventoryPage({ searchParams }: InventoryPageProps) {
  return (
    <Suspense fallback={<InventoryLoading />}>
      <InventoryContent searchParams={searchParams} />
    </Suspense>
  );
}
