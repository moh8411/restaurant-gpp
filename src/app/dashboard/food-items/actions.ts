
"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { requireSuperAdmin } from "@/lib/auth/require-super-admin";

export type FoodActionState = {
  success: boolean;
  message: string;
};

type StockUnit = "kg" | "l" | "pcs";
type PurchaseUnit =
  | "kg"
  | "g"
  | "l"
  | "ml"
  | "pcs"
  | "box"
  | "bag";

const stockUnits = ["kg", "l", "pcs"];
const purchaseUnits = [
  "kg", "g", "l", "ml", "pcs", "box", "bag"
];

function result(
  success: boolean,
  message: string
): FoodActionState {
  return { success, message };
}

function readNumber(
  value: FormDataEntryValue | null,
  decimalPlaces: number
): number | null {
  if (typeof value !== "string") return null;

  const pattern = new RegExp(
    `^\\d+(?:\\.\\d{1,${decimalPlaces}})?$`
  );

  if (!pattern.test(value.trim())) return null;

  const number = Number(value);

  if (
    !Number.isFinite(number) ||
    number > 1_000_000_000
  ) {
    return null;
  }

  return number;
}

function readFoodForm(formData: FormData) {
  const name = String(formData.get("name_ar") ?? "")
    .normalize("NFC")
    .trim()
    .replace(/\s+/g, " ");

  const stockUnit = String(
    formData.get("stock_unit") ?? ""
  ) as StockUnit;

  const purchaseUnit = String(
    formData.get("default_purchase_unit") ?? ""
  ) as PurchaseUnit;

  const conversion = readNumber(
    formData.get("default_units_to_stock_unit"),
    4
  );

  const threshold = readNumber(
    formData.get("low_stock_threshold"),
    3
  );

  if (
    name.length < 2 ||
    name.length > 120 ||
    !/[\u0621-\u064A]/u.test(name) ||
    /[\u0000-\u001F\u007F]/.test(name)
  ) {
    return {
      error: "Enter a valid Arabic food item name (2–120 characters).",
    };
  }

  if (
    !stockUnits.includes(stockUnit) ||
    !purchaseUnits.includes(purchaseUnit)
  ) {
    return { error: "Invalid measurement unit." };
  }

  if (
    conversion === null ||
    conversion <= 0 ||
    threshold === null
  ) {
    return {
      error: "Enter a valid conversion and stock threshold.",
    };
  }

  const fixedConversions: Record<
    StockUnit,
    Record<string, number>
  > = {
    kg: { kg: 1, g: 0.001 },
    l: { l: 1, ml: 0.001 },
    pcs: { pcs: 1 },
  };

  const isPackage =
    purchaseUnit === "box" ||
    purchaseUnit === "bag";

  if (
    !isPackage &&
    fixedConversions[stockUnit][purchaseUnit] !==
      conversion
  ) {
    return {
      error: "Purchase unit is not compatible with the inventory unit.",
    };
  }

  return {
    data: {
      name_ar: name,
      stock_unit: stockUnit,
      default_purchase_unit: purchaseUnit,
      default_units_to_stock_unit: conversion,
      low_stock_threshold: threshold,
    },
  };
}

async function logAction(
  actorId: string,
  action: string,
  recordId: string,
  details: Record<string, unknown>
) {
  const admin = createAdminClient();

  const { error } = await admin
    .from("audit_logs")
    .insert({
      actor_id: actorId,
      action,
      table_name: "food_items",
      record_id: recordId,
      details,
    });

  if (error) {
    console.error("Food audit error:", error.code);
  }
}

// CREATE FOOD ITEM
export async function createFoodItem(
  _previous: FoodActionState,
  formData: FormData
): Promise<FoodActionState> {
  const actorId = await requireSuperAdmin();

  const parsed = readFoodForm(formData);

  if (!parsed.data) {
    return result(false, parsed.error ?? "Invalid item.");
  }

  const supabase = await createClient();

  const { data, error } = await supabase
    .from("food_items")
    .insert({
      ...parsed.data,
      is_active: true,
    })
    .select("id")
    .single();

  if (error) {
    if (error.code === "23505") {
      return result(false, "Food item already exists.");
    }

    console.error("Create food item:", error.message);

    return result(false, "Unable to create food item.");
  }

  await logAction(
    actorId,
    "food_item_created",
    data.id,
    { name_ar: parsed.data.name_ar }
  );

  revalidatePath("/dashboard/food-items");
  revalidatePath("/dashboard");

  return result(
    true,
    `Food item "${parsed.data.name_ar}" created successfully.`
  );
}

// UPDATE FOOD ITEM
export async function updateFoodItem(
  _previous: FoodActionState,
  formData: FormData
): Promise<FoodActionState> {
  const actorId = await requireSuperAdmin();

  const itemId = String(formData.get("itemId") ?? "");

  const parsed = readFoodForm(formData);

  if (!parsed.data) {
    return result(false, parsed.error ?? "Invalid item.");
  }

  const supabase = await createClient();

  const { data: existing, error: lookupError } =
    await supabase
      .from("food_items")
      .select("name_ar, stock_unit")
      .eq("id", itemId)
      .maybeSingle();

  if (lookupError || !existing) {
    return result(false, "Food item not found.");
  }

  // The inventory unit cannot change after creation.
  // This protects historical stock calculations.
  if (existing.stock_unit !== parsed.data.stock_unit) {
    return result(
      false,
      "Inventory unit cannot be changed after creating an item."
    );
  }

  const { error } = await supabase
    .from("food_items")
    .update(parsed.data)
    .eq("id", itemId);

  if (error) {
    if (error.code === "23505") {
      return result(false, "Food item already exists.");
    }

    console.error("Update food item:", error.message);

    return result(false, "Unable to update food item.");
  }

  await logAction(
    actorId,
    "food_item_updated",
    itemId,
    {
      previous_name: existing.name_ar,
      new_name: parsed.data.name_ar,
    }
  );

  revalidatePath("/dashboard/food-items");
  revalidatePath("/dashboard");

  return result(true, "Food item updated successfully.");
}

// ACTIVATE / DEACTIVATE FOOD ITEM
export async function setFoodItemStatus(
  _previous: FoodActionState,
  formData: FormData
): Promise<FoodActionState> {
  const actorId = await requireSuperAdmin();

  const itemId = String(formData.get("itemId") ?? "");
  const status = String(formData.get("isActive") ?? "");

  if (!["true", "false"].includes(status)) {
    return result(false, "Invalid status.");
  }

  const supabase = await createClient();
  const isActive = status === "true";

  const { data, error } = await supabase
    .from("food_items")
    .update({ is_active: isActive })
    .eq("id", itemId)
    .select("id, name_ar")
    .maybeSingle();

  if (error || !data) {
    return result(false, "Unable to update item status.");
  }

  await logAction(
    actorId,
    isActive
      ? "food_item_activated"
      : "food_item_deactivated",
    data.id,
    { name_ar: data.name_ar }
  );

  revalidatePath("/dashboard/food-items");
revalidatePath("/dashboard");
  return result(
    true,
    isActive
      ? "Food item activated successfully."
      : "Food item deactivated successfully."
  );
}
