
"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";

export type PurchaseActionState = {
  success: boolean;
  message: string;
  billId: string | null;
};

type PurchaseLineInput = {
  food_item_id: string;
  quantity: string;
  purchase_unit: string;
  units_to_stock_unit: string;
  unit_price: string;
};

const initialError = (
  message: string
): PurchaseActionState => ({
  success: false,
  message,
  billId: null,
});

const uuidPattern =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const allowedUnits = [
  "kg", "g", "l", "ml", "pcs", "box", "bag",
];

function validNumber(
  value: string,
  integerDigits: number,
  decimalDigits: number,
  max: number,
  allowZero = false
) {
  const pattern = new RegExp(
    `^[0-9]{1,${integerDigits}}(\\.[0-9]{1,${decimalDigits}})?$`
  );

  if (!pattern.test(value)) return false;

  const number = Number(value);

  return (
    Number.isFinite(number) &&
    (allowZero ? number >= 0 : number > 0) &&
    number <= max
  );
}

function isPurchaseLine(
  value: unknown
): value is PurchaseLineInput {
  if (!value || typeof value !== "object") {
    return false;
  }

  const line = value as Record<string, unknown>;

  if (
    typeof line.food_item_id !== "string" ||
    typeof line.quantity !== "string" ||
    typeof line.purchase_unit !== "string" ||
    typeof line.units_to_stock_unit !== "string" ||
    typeof line.unit_price !== "string"
  ) {
    return false;
  }

  return (
    uuidPattern.test(line.food_item_id) &&
    allowedUnits.includes(line.purchase_unit) &&
    validNumber(line.quantity, 10, 3, 1000000) &&
    validNumber(
      line.units_to_stock_unit,
      10,
      4,
      1000000
    ) &&
    validNumber(
      line.unit_price,
      14,
      4,
      10000000000,
      true
    )
  );
}

export async function createPurchaseBill(
  _previous: PurchaseActionState,
  formData: FormData
): Promise<PurchaseActionState> {
  const supabase = await createClient();

  // 1. Verify the signed-in user.
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    return initialError("Please sign in again.");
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
    !["member", "super_admin"].includes(profile.role)
  ) {
    return initialError(
      "Your account is not authorized."
    );
  }

  // 3. Read bill header.
  const billDate = String(
    formData.get("bill_date") ?? ""
  );

  const supplier = String(
    formData.get("supplier_name") ?? ""
  ).trim();

  const currency = String(
    formData.get("currency") ?? ""
  );

  const rateText = String(
    formData.get("usd_to_iqd") ?? ""
  ).trim();

  const notes = String(
    formData.get("notes") ?? ""
  ).trim();

  if (!/^\d{4}-\d{2}-\d{2}$/.test(billDate)) {
    return initialError("Enter a valid bill date.");
  }

  if (
    supplier.length > 120 ||
    notes.length > 500
  ) {
    return initialError(
      "Supplier name or notes are too long."
    );
  }

  if (!["IQD", "USD"].includes(currency)) {
    return initialError("Invalid currency.");
  }

  let exchangeRate: number | null = null;

  if (currency === "USD") {
    if (
      !validNumber(rateText, 8, 4, 10000000)
    ) {
      return initialError(
        "Enter a valid USD to IQD exchange rate."
      );
    }

    exchangeRate = Number(rateText);
  }

  // 4. Read the food items.
  let parsedItems: unknown;

  try {
    parsedItems = JSON.parse(
      String(formData.get("items_json") ?? "")
    );
  } catch {
    return initialError("Invalid purchase items.");
  }

  if (
    !Array.isArray(parsedItems) ||
    parsedItems.length < 1 ||
    parsedItems.length > 30 ||
    !parsedItems.every(isPurchaseLine)
  ) {
    return initialError(
      "Add 1 to 30 valid food items."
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
  return {
    success: false,
    message: "Submission ID is missing. Refresh the page and try again.",
    billId: null,
  };
}
  // 5. Atomic PostgreSQL transaction.
const { data: billId, error } =
  await supabase.rpc("create_gpp_purchase_once", {
      p_request_key: requestKey,
      p_bill_date: billDate,
      p_supplier_name: supplier || null,
      p_currency: currency,
      p_usd_to_iqd: exchangeRate,
      p_notes: notes || null,
      p_items: parsedItems,
    });

  if (error) {
    console.error("Purchase bill error:", {
      code: error.code,
      message: error.message,
    });

    const safeErrors = [
      "Invalid currency",
      "Invalid purchase quantity",
      "Invalid unit conversion",
      "Invalid unit price",
      "Invalid purchase values",
      "Incompatible purchase unit",
      "Food item not found or inactive",
      "Valid USD to IQD rate is required",
      "A bill must have 1 to 30 items",
    ];

    return initialError(
      safeErrors.includes(error.message) || /^Month \d{4}-\d{2} is closed/.test(error.message)
        ? error.message
        : "Unable to save purchase bill. Check the entries and try again."
    );
  }

  if (typeof billId !== "string") {
    return initialError(
      "The database did not return a valid bill ID."
    );
  }

  revalidatePath("/dashboard/purchases");
  revalidatePath("/dashboard/inventory");
  revalidatePath("/dashboard/corrections");
  revalidatePath("/dashboard");
  revalidatePath("/dashboard/monthly-attendance");
  revalidatePath("/dashboard/reports");
  revalidatePath("/dashboard/reports/companies");
  return {
    success: true,
    message: "Purchase bill saved successfully.",
    billId,
  };
}
