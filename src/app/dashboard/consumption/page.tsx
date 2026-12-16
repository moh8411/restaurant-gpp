import { PageHeading } from "@/components/page-heading";
import { todayInBaghdad } from "@/lib/calendar-date";
import { Suspense } from "react";
import { connection } from "next/server";
import { redirect } from "next/navigation";

import { createClient } from "@/lib/supabase/server";


import {
  ConsumptionManager,
  type ConsumptionFood,
  type ConsumptionHistory,
} from "./consumption-manager";

import styles from "../purchases/transactions.module.css";

async function ConsumptionContent() {
  // Read authentication and inventory at request time.
  await connection();

  const supabase = await createClient();

  // 1. Verify logged-in user.
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    redirect("/login");
  }

  // 2. Verify the Restaurant GPP account.
  const { data: profile, error: profileError } =
    await supabase
      .from("profiles")
      .select("role, is_active")
      .eq("id", user.id)
      .maybeSingle();

  if (
    profileError ||
    !profile?.is_active ||
    !["super_admin", "member"].includes(profile.role)
  ) {
    redirect("/login");
  }

  // 3. Load inventory and recent consumption.
  const [inventoryResult, historyResult] =
    await Promise.all([
      supabase.rpc("get_gpp_inventory"),

      supabase
        .from("consumption_records")
        .select(
          "id, consumption_date, meal, notes, created_at, created_by"
        )
        .is("voided_at", null)
        .order("created_at", { ascending: false })
        .limit(20),
    ]);

  if (inventoryResult.error || historyResult.error) {
    console.error("Consumption loading error:", {
      inventory: inventoryResult.error?.message,
      history: historyResult.error?.message,
    });

    return (
      <div className={styles.stack}>
        <PageHeading title="Daily Food Consumption" />
        <p className={styles.notice} data-tone="error" role="alert">Unable to load consumption data.</p>
      </div>
    );
  }

  // 4. Prepare food choices.
  const rawInventory: unknown =
    inventoryResult.data ?? [];

  if (!Array.isArray(rawInventory)) {
    return (
      <div className={styles.stack}>
        <PageHeading title="Daily Food Consumption" />
        <p className={styles.notice} data-tone="error" role="alert">Unable to load inventory for consumption.</p>
      </div>
    );
  }

  const foods: ConsumptionFood[] = rawInventory.map(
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
        remaining: Number(row.remaining ?? 0),
        is_active: row.is_active === true,
      };
    }
  );

  const records = historyResult.data ?? [];

  // 5. Load the ingredients used in visible records.
  let consumptionLines: {
    id: string;
    consumption_id: string;
    food_item_id: string;
    quantity: number;
  }[] = [];

  if (records.length > 0) {
    const { data, error } = await supabase
      .from("consumption_items")
      .select(
        "id, consumption_id, food_item_id, quantity"
      )
      .in(
        "consumption_id",
        records.map((record) => record.id)
      );

    if (error) {
      console.error(
        "Consumption items loading error:",
        error.message
      );

      return (
        <div className={styles.stack}>
          <PageHeading title="Daily Food Consumption" />
          <p className={styles.notice} data-tone="error" role="alert">Unable to load consumption ingredients.</p>
        </div>
      );
    }

    consumptionLines = (data ?? []).map(
      (line) => ({
        id: line.id,
        consumption_id: line.consumption_id,
        food_item_id: line.food_item_id,
        quantity: Number(line.quantity),
      })
    );
  }

  // 6. Load usernames for the history.
  const creatorIds = [
    ...new Set(
      records.map((record) => record.created_by).filter(Boolean)
    ),
  ];

  const usernames = new Map<string, string>();

  if (creatorIds.length > 0) {
    const { data, error } = await supabase
      .from("profiles")
      .select("id, username")
      .in("id", creatorIds);

    if (error) {
      console.error(
        "Consumption usernames loading error:",
        error.message
      );
    } else {
      (data ?? []).forEach((person) => {
        usernames.set(person.id, person.username);
      });
    }
  }

  // 7. Match food IDs with Arabic names.
  const foodMap = new Map(
    foods.map((food) => [food.food_item_id, food])
  );

  const history: ConsumptionHistory[] =
    records.map((record) => {
      const items = consumptionLines
        .filter(
          (line) =>
            line.consumption_id === record.id
        )
        .map((line) => {
          const food = foodMap.get(
            line.food_item_id
          );

          return {
            id: line.id,
            name_ar: food?.name_ar ?? "Unknown Item",
            quantity: line.quantity,
            stock_unit: food?.stock_unit ?? "",
          };
        });

      return {
        id: record.id,
        consumption_date: record.consumption_date,
        meal: record.meal,
        notes: record.notes,
        created_by_username:
          usernames.get(record.created_by) ??
          "Staff Member",
        items,
      };
    });

  return (
    <ConsumptionManager
      foods={foods}
      records={history}
      today={todayInBaghdad()}
    />
  );
}

function ConsumptionLoading() {
  return (
    <div className={styles.stack}>
      <PageHeading title="Daily Food Consumption" />
      <p className={`work-panel ${styles.empty}`} role="status">Loading food items and consumption records…</p>
    </div>
  );
}

export default function ConsumptionPage() {
  return (
    <Suspense fallback={<ConsumptionLoading />}>
      <ConsumptionContent />
    </Suspense>
  );
}
