
"use server";

import { revalidatePath } from "next/cache";

import { createClient } from "@/lib/supabase/server";
import { requireSuperAdmin } from "@/lib/auth/require-super-admin";

export type CorrectionActionState = {
  success: boolean;
  message: string;
  recordId: string | null;
};

const uuidPattern =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

// Explicit result type fixes TypeScript narrowing.
type CorrectionInput =
  | {
      ok: true;
      id: string;
      reason: string;
    }
  | {
      ok: false;
      error: string;
    };

function failure(
  message: string
): CorrectionActionState {
  return {
    success: false,
    message,
    recordId: null,
  };
}

function readCorrection(
  formData: FormData
): CorrectionInput {
  const id = String(
    formData.get("record_id") ?? ""
  );

  const reason = String(
    formData.get("reason") ?? ""
  ).trim();

  if (!uuidPattern.test(id)) {
    return {
      ok: false,
      error: "Invalid record ID.",
    };
  }

  if (
    reason.length < 8 ||
    reason.length > 300
  ) {
    return {
      ok: false,
      error:
        "Enter a correction reason of 8 to 300 characters.",
    };
  }

  return {
    ok: true,
    id,
    reason,
  };
}

function refreshAffectedPages() {
  revalidatePath("/dashboard/corrections");
  revalidatePath("/dashboard/inventory");
  revalidatePath("/dashboard/purchases");
  revalidatePath("/dashboard/consumption");
  revalidatePath("/dashboard/reports");
  revalidatePath("/dashboard/reports/companies");
  revalidatePath("/dashboard/monthly-attendance");
  revalidatePath("/dashboard");
}

// ========================================
// VOID PURCHASE BILL
// ========================================

export async function voidPurchaseBill(
  _previous: CorrectionActionState,
  formData: FormData
): Promise<CorrectionActionState> {
  await requireSuperAdmin();

  const input = readCorrection(formData);

  // TypeScript now knows input.error is a string.
  if (!input.ok) {
    return failure(input.error);
  }

  const supabase = await createClient();

  const { data, error } = await supabase.rpc(
    "void_gpp_purchase_bill",
    {
      p_bill_id: input.id,
      p_reason: input.reason,
    }
  );

  if (error) {
    console.error("Purchase correction failed:", {
      code: error.code,
      message: error.message,
    });

    if (/^Month \d{4}-\d{2} is closed/.test(error.message)) return failure(error.message);
    if (
      error.message.includes(
        "Cannot void purchase: insufficient stock remains"
      )
    ) {
      return failure(
        "This purchase cannot be voided because " +
        "its stock has already been used. " +
        "Reconcile the inventory before attempting " +
        "the correction."
      );
    }

    if (/^Month \d{4}-\d{2} is closed/.test(error.message)) return failure(error.message);
    if (
      error.message.includes("already voided")
    ) {
      return failure(
        "This purchase bill was already voided."
      );
    }

    return failure(
      "Unable to void this purchase bill."
    );
  }

  if (typeof data !== "string") {
    return failure(
      "No confirmation was returned by the database."
    );
  }

  refreshAffectedPages();

  return {
    success: true,
    message:
      "Purchase bill voided. Its inventory and " +
      "report effects were reversed.",
    recordId: data,
  };
}

// ========================================
// VOID CONSUMPTION RECORD
// ========================================

export async function voidConsumptionRecord(
  _previous: CorrectionActionState,
  formData: FormData
): Promise<CorrectionActionState> {
  await requireSuperAdmin();

  const input = readCorrection(formData);

  // TypeScript now knows input.error is a string.
  if (!input.ok) {
    return failure(input.error);
  }

  const supabase = await createClient();

  const { data, error } = await supabase.rpc(
    "void_gpp_consumption",
    {
      p_record_id: input.id,
      p_reason: input.reason,
    }
  );

  if (error) {
    console.error(
      "Consumption correction failed:",
      {
        code: error.code,
        message: error.message,
      }
    );

    if (/^Month \d{4}-\d{2} is closed/.test(error.message)) return failure(error.message);
    if (
      error.message.includes("already voided")
    ) {
      return failure(
        "This consumption record was already voided."
      );
    }

    return failure(
      "Unable to void this consumption record."
    );
  }

  if (typeof data !== "string") {
    return failure(
      "No confirmation was returned by the database."
    );
  }

  refreshAffectedPages();

  return {
    success: true,
    message:
      "Consumption record voided. " +
      "The food quantities were restored.",
    recordId: data,
  };
}
