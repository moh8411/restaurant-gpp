
import { loadStore } from "./insights/load";
import { dailyInsights } from "./insights/model";
import { todayInBaghdad, shiftCalendarDay } from "@/lib/calendar-date";
import { Suspense } from "react";
import { connection } from "next/server";

import { createClient } from "@/lib/supabase/server";
import { requireSuperAdmin } from "@/lib/auth/require-super-admin";

import DashboardOverview, {
  type DashboardStockItem,
} from "./dashboard-overview";
import { loadDashboardAttendance } from "./meal-attention";
import { isSourceReport, withRegisterAttendance } from "./reports/register-report";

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
  const weekStart = shiftCalendarDay(today, -6);

  const supabase = await createClient();

  // Load all dashboard data using the
  // authenticated user session.
  const [
    todayResult,
    weekResult,
    inventoryResult,
    attendance, store,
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

    loadDashboardAttendance(supabase, shiftCalendarDay(today,-7), today).catch((error: unknown) => {
      console.error("Dashboard attendance load failed:", error);
      return null;
    }),
    loadStore(supabase,shiftCalendarDay(today,-7),today),
  ]);

  // ========================================
  // CHECK DATABASE ERRORS
  // ========================================

  if (
    todayResult.error ||
    weekResult.error ||
    inventoryResult.error ||
    !attendance
  ) {
    console.error("Dashboard data load failed:", {
      today: todayResult.error?.message,
      week: weekResult.error?.message,
      inventory: inventoryResult.error?.message,
      attendanceUnavailable: !attendance,
    });

    return (
      <DashboardError
        message="Unable to load the dashboard. Verify access to attendance, reporting and inventory data."
      />
    );
  }

  // ========================================
  // VALIDATE REPORTS
  // ========================================

  if (
    !isSourceReport(todayResult.data) ||
    !isSourceReport(weekResult.data)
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

  let todayReport, weeklyReport;
  try {
    todayReport = withRegisterAttendance(todayResult.data, attendance.source, today, today);
    weeklyReport = withRegisterAttendance(weekResult.data, attendance.source, weekStart, today);
  } catch (error) {
    console.error("Dashboard attendance calculation failed:", error);
    return <DashboardError message="Unable to calculate attendance from the register." />;
  }

  return (
    <DashboardOverview
      insights={dailyInsights(today,attendance.source,attendance.groups,store)}
      today={today}
      todayReport={todayReport}
      weeklyReport={weeklyReport}
      inventory={inventory}
      activeCompanies={attendance.source.companies.filter(company => company.is_active).length}
      mealAttention={attendance.progress}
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
