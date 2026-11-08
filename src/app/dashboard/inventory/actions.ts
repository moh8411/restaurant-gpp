
"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { requireSuperAdmin } from "@/lib/auth/require-super-admin";

export type AdjustmentState = {
  success: boolean;
  message: string;
};

const uuidPattern =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function result(
  success: boolean,
  message: string
): AdjustmentState {
  return { success, message };
}

export async function createInventoryAdjustment(
  _previous: AdjustmentState,
  formData: FormData
): Promise<AdjustmentState> {
  // 1. Verify Super Admin permissions.
  await requireSuperAdmin();

  // 2. Read submitted form values.
  const foodItemId = String(
    formData.get("food_item_id") ?? ""
  );

  const quantityText = String(
    formData.get("quantity_change") ?? ""
  ).trim();

  const reason = String(
    formData.get("reason") ?? ""
  ).trim();

  // 3. Validate food item ID.
  if (!uuidPattern.test(foodItemId)) {
    return result(false, "Select a valid food item.");
  }

  // 4. Validate signed quantity.
  // Examples: 10, -5, 0.500
  if (
    !/^-?\d{1,7}(?:\.\d{1,3})?$/.test(quantityText)
  ) {
    return result(
      false,
      "Enter a valid quantity with up to 3 decimal places."
    );
  }

  const quantity = Number(quantityText);

  if (
    !Number.isFinite(quantity) ||
    quantity === 0 ||
    Math.abs(quantity) > 1000000
  ) {
    return result(
      false,
      "Adjustment quantity must be nonzero and not exceed 1,000,000."
    );
  }

  // 5. Require an explanation.
  if (reason.length < 5 || reason.length > 300) {
    return result(
      false,
      "Reason must contain 5 to 300 characters."
    );
  }

  // 6. Use the signed-in Supabase client.
  const supabase = await createClient();

  const { data, error } = await supabase.rpc(
    "create_gpp_inventory_adjustment",
    {
      p_food_item_id: foodItemId,
      p_quantity_change: quantity,
      p_reason: reason,
    }
  );

  if (error) {
    console.error("Inventory adjustment failed:", {
      code: error.code,
      message: error.message,
    });

    if (
      error.message.includes(
        "Insufficient stock for adjustment"
      )
    ) {
      return result(
        false,
        "Insufficient stock. This correction would make inventory negative."
      );
    }

    return result(
      false,
      "Unable to save inventory adjustment."
    );
  }

  if (typeof data !== "string") {
    return result(
      false,
      "The database did not return an adjustment ID."
    );
  }

  // 7. Refresh inventory.
  revalidatePath("/dashboard/inventory");
revalidatePath("/dashboard");
  return result(
    true,
    "Inventory adjustment saved successfully."
  );
}
