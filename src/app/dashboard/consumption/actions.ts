
"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";

export type ConsumptionActionState = {
  success: boolean;
  message: string;
  recordId: string | null;
};

function fail(message: string): ConsumptionActionState {
  return {
    success: false,
    message,
    recordId: null,
  };
}

const uuidPattern =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

type ConsumptionLine = {
  food_item_id: string;
  quantity: string;
};

function validLine(value: unknown): value is ConsumptionLine {
  if (!value || typeof value !== "object") {
    return false;
  }

  const line = value as Record<string, unknown>;

  if (
    typeof line.food_item_id !== "string" ||
    typeof line.quantity !== "string"
  ) {
    return false;
  }

  if (!uuidPattern.test(line.food_item_id)) {
    return false;
  }

  if (!/^[0-9]{1,9}(\.[0-9]{1,3})?$/.test(line.quantity)) {
    return false;
  }

  const quantity = Number(line.quantity);

  return (
    Number.isFinite(quantity) &&
    quantity > 0 &&
    quantity <= 1000000
  );
}

export async function createConsumption(
  _previous: ConsumptionActionState,
  formData: FormData
): Promise<ConsumptionActionState> {
  // 1. Verify the current session.
  const supabase = await createClient();

  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    return fail("Please sign in again.");
  }

  // 2. Verify the Restaurant GPP profile.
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
    return fail("Your account is not authorized.");
  }

  // 3. Read basic information.
  const date = String(
    formData.get("consumption_date") ?? ""
  );

  const meal = String(
    formData.get("meal") ?? ""
  );

  const notes = String(
    formData.get("notes") ?? ""
  ).trim();

  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) {
    return fail("Select a valid consumption date.");
  }

  const parsedDate = new Date(`${date}T12:00:00Z`);

  if (
    Number.isNaN(parsedDate.getTime()) ||
    parsedDate.toISOString().slice(0, 10) !== date
  ) {
    return fail("Invalid calendar date.");
  }

  if (
    !["breakfast", "lunch", "dinner"].includes(meal)
  ) {
    return fail("Select a valid meal.");
  }

  if (notes.length > 500) {
    return fail("Notes cannot exceed 500 characters.");
  }

  // 4. Parse ingredient quantities.
  let parsedItems: unknown;

  try {
    parsedItems = JSON.parse(
      String(formData.get("items_json") ?? "")
    );
  } catch {
    return fail("Invalid food items.");
  }

  if (
    !Array.isArray(parsedItems) ||
    parsedItems.length < 1 ||
    parsedItems.length > 30 ||
    !parsedItems.every(validLine)
  ) {
    return fail(
      "Add 1 to 30 valid food items with quantities."
    );
  }

  const items = parsedItems as ConsumptionLine[];

  const uniqueItems = new Set(
    items.map((item) => item.food_item_id)
  );

  if (uniqueItems.size !== items.length) {
    return fail(
      "The same food item cannot appear twice."
    );
  }

const requestKey = String(
  formData.get("request_key") ?? ""
);

if (
  !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(
    requestKey
  )
) {
  return fail(
    "Submission ID is missing. Refresh the page and try again."
  );
}

  // 5. Save through the atomic PostgreSQL function.
const { data: recordId, error } =
  await supabase.rpc("create_gpp_consumption_once", {
    p_request_key: requestKey,
      p_consumption_date: date,
      p_meal: meal,
      p_notes: notes || null,
      p_items: items,
    });

  if (error) {
    console.error("Consumption error:", {
      code: error.code,
      message: error.message,
    });

    const allowedMessages = [
      "Insufficient stock for one of the selected items",
      "Food item not found or inactive",
      "Future consumption dates are not allowed",
      "Duplicate food item",
      "Invalid consumption quantity",
    ];

    return fail(
      allowedMessages.includes(error.message) || /^Month \d{4}-\d{2} is closed/.test(error.message)
        ? error.message
        : "Unable to save consumption. Please check the entries."
    );
  }

  if (typeof recordId !== "string") {
    return fail(
      "The database did not return a consumption ID."
    );
  }

  // 6. Refresh affected pages.
  revalidatePath("/dashboard/consumption");
  revalidatePath("/dashboard/inventory");
  revalidatePath("/dashboard/corrections");
  revalidatePath("/dashboard");
  revalidatePath("/dashboard/monthly-attendance");
  revalidatePath("/dashboard/reports");
  revalidatePath("/dashboard/reports/companies");
  return {
    success: true,
    message: "Food consumption saved successfully.",
    recordId,
  };
}
