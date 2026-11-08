
import { Suspense } from "react";
import { connection } from "next/server";

import { createClient } from "@/lib/supabase/server";
import { requireSuperAdmin } from "@/lib/auth/require-super-admin";

import DashboardOverview, {
  type DashboardStockItem,
} from "./dashboard-overview";

import type { ReportsData } from "./reports/reports-dashboard";

// ==========================================
// DATE HELPERS
// ==========================================

function todayInBaghdad() {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: "Asia/Baghdad",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(new Date());

  const get = (type: string) =>
    parts.find((part) => part.type === type)?.value ?? "";

  return `${get("year")}-${get("month")}-${get("day")}`;
}

function daysBefore(date: string, days: number) {
  const value = new Date(`${date}T12:00:00Z`);

  value.setUTCDate(value.getUTCDate() - days);

  return value.toISOString().slice(0, 10);
}

// ==========================================
// VERIFY REPORT RESPONSE
// ==========================================

function isReportsData(
  value: unknown
): value is ReportsData {
  if (
    !value ||
    typeof value !== "object" ||
    Array.isArray(value)
  ) {
    return false;
  }

  const report = value as Record<string, unknown>;

  if (
    !report.summary ||
    typeof report.summary !== "object" ||
    Array.isArray(report.summary)
  ) {
    return false;
  }

  const summary = report.summary as Record<
    string,
    unknown
  >;

  return (
    typeof summary.total_visits === "number" &&
    typeof summary.iraqi_visits === "number" &&
    typeof summary.pakistani_visits === "number" &&
    typeof summary.bill_count === "number" &&
    typeof summary.consumption_count === "number" &&
    typeof summary.purchases_iqd === "string" &&
    typeof summary.purchases_usd === "string" &&
    typeof summary.total_iqd_equivalent === "string" &&
    Array.isArray(report.daily) &&
    Array.isArray(report.companies) &&
    Array.isArray(report.consumption) &&
    Array.isArray(report.food_purchases)
  );
}

// ==========================================
// ERROR COMPONENT
// ==========================================

function DashboardError({
  message,
}: {
  message: string;
}) {
  return (
    <div className="rounded-2xl border border-red-200 bg-red-50 p-5">
      <h1 className="text-lg font-bold text-red-800">
        Dashboard Data Error
      </h1>

      <p className="mt-2 text-sm text-red-700">
        {message}
      </p>

      <p className="mt-3 text-xs text-red-600">
        Check the server terminal and Supabase SQL
        functions before continuing.
      </p>
    </div>
  );
}

// ==========================================
// REAL SUPABASE DASHBOARD
// ==========================================

async function DashboardContent() {
  // Next.js 16: wait until a real request exists.
  await connection();

  // Super Admin only.
  await requireSuperAdmin();

  const today = todayInBaghdad();
  const weekStart = daysBefore(today, 6);

  const supabase = await createClient();

  // Load all dashboard data using the
  // authenticated user session.
  const [
    todayResult,
    weekResult,
    inventoryResult,
    companiesResult,
  ] = await Promise.all([
    // Today's attendance, purchases,
    // consumption, and company totals.
    supabase.rpc("get_gpp_reports", {
      p_from: today,
      p_to: today,
    }),

    // Seven calendar days, including today.
    supabase.rpc("get_gpp_reports", {
      p_from: weekStart,
      p_to: today,
    }),

    // Live inventory balances and warnings.
    supabase.rpc("get_gpp_inventory"),

    // Count active registered companies.
    supabase
      .from("companies")
      .select("id", {
        count: "exact",
        head: true,
      })
      .eq("is_active", true),
  ]);

  // ========================================
  // CHECK DATABASE ERRORS
  // ========================================

  if (
    todayResult.error ||
    weekResult.error ||
    inventoryResult.error ||
    companiesResult.error
  ) {
    console.error("Dashboard data load failed:", {
      today: todayResult.error?.message,
      week: weekResult.error?.message,
      inventory: inventoryResult.error?.message,
      companies: companiesResult.error?.message,
    });

    return (
      <DashboardError
        message={
          "Unable to load dashboard data. " +
          "Verify the Step 9 inventory function " +
          "and Step 12 reporting function."
        }
      />
    );
  }

  // ========================================
  // VALIDATE REPORTS
  // ========================================

  if (
    !isReportsData(todayResult.data) ||
    !isReportsData(weekResult.data)
  ) {
    return (
      <DashboardError
        message="Supabase returned an invalid reporting structure."
      />
    );
  }

  if (!Array.isArray(inventoryResult.data)) {
    return (
      <DashboardError
        message="Supabase returned an invalid inventory structure."
      />
    );
  }

  // ========================================
  // CONVERT INVENTORY DATA
  // ========================================

  const inventory: DashboardStockItem[] =
    inventoryResult.data.map((entry: unknown) => {
      const row =
        entry &&
        typeof entry === "object" &&
        !Array.isArray(entry)
          ? (entry as Record<string, unknown>)
          : {};

      return {
        food_item_id: String(
          row.food_item_id ?? ""
        ),
        name_ar: String(
          row.name_ar ?? ""
        ),
        stock_unit: String(
          row.stock_unit ?? ""
        ),
        remaining: String(
          row.remaining ?? "0"
        ),
        low_stock_threshold: String(
          row.low_stock_threshold ?? "0"
        ),
        is_active: row.is_active === true,
        is_low_stock: row.is_low_stock === true,
      };
    });

  // ========================================
  // RENDER REAL DASHBOARD
  // ========================================

  return (
    <DashboardOverview
      today={today}
      todayReport={todayResult.data}
      weeklyReport={weekResult.data}
      inventory={inventory}
      activeCompanies={companiesResult.count ?? 0}
    />
  );
}

// ==========================================
// LOADING PLACEHOLDER
// ==========================================

function DashboardLoading() {
  return (
    <div className="space-y-6">
      <div className="space-y-3">
        <div className="h-9 w-60 animate-pulse rounded-xl bg-slate-200" />

        <div className="h-5 w-40 animate-pulse rounded-lg bg-slate-100" />
      </div>

      <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
        {[1, 2, 3, 4].map((item) => (
          <div
            key={item}
            className="h-32 animate-pulse rounded-2xl bg-slate-100"
          />
        ))}
      </div>

      <div className="grid grid-cols-3 gap-3">
        {[1, 2, 3].map((item) => (
          <div
            key={item}
            className="h-28 animate-pulse rounded-2xl bg-slate-100"
          />
        ))}
      </div>

      <div className="h-64 animate-pulse rounded-2xl bg-slate-100" />
    </div>
  );
}

// ==========================================
// MAIN ROUTE
// ==========================================

export default function DashboardPage() {
  return (
    <Suspense fallback={<DashboardLoading />}>
      <DashboardContent />
    </Suspense>
  );
}
