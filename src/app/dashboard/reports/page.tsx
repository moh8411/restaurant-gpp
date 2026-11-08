
import { Suspense } from "react";
import { connection } from "next/server";
import Link from "next/link";

import { createClient } from "@/lib/supabase/server";
import { requireSuperAdmin } from "@/lib/auth/require-super-admin";

import ReportsDashboard, {
  type ReportsData,
  type ReportInventoryItem,
} from "./reports-dashboard";

type SearchParams = {
  from?: string | string[];
  to?: string | string[];
};

type PageProps = {
  searchParams: Promise<SearchParams>;
};

// ==========================================
// DATE UTILITIES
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

function validDate(value: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    return false;
  }

  const date = new Date(`${value}T12:00:00Z`);

  return (
    !Number.isNaN(date.getTime()) &&
    date.toISOString().slice(0, 10) === value
  );
}

function validRange(
  from: string,
  to: string,
  today: string
) {
  if (!validDate(from) || !validDate(to)) {
    return false;
  }

  if (from > to || to > today) {
    return false;
  }

  const fromTime = Date.parse(`${from}T12:00:00Z`);
  const toTime = Date.parse(`${to}T12:00:00Z`);

  const days = Math.round(
    (toTime - fromTime) / 86400000
  );

  return days >= 0 && days <= 365;
}

// ==========================================
// VALIDATE REPORT RESPONSE
// ==========================================

function isReportsData(
  value: unknown
): value is ReportsData {
  if (!value || typeof value !== "object") {
    return false;
  }

  const object = value as Record<string, unknown>;

  return (
    object.summary !== null &&
    typeof object.summary === "object" &&
    Array.isArray(object.daily) &&
    Array.isArray(object.companies) &&
    Array.isArray(object.consumption) &&
    Array.isArray(object.food_purchases)
  );
}

// ==========================================
// LOAD REPORTS AND INVENTORY
// ==========================================

async function ReportsContent({
  searchParams,
}: PageProps) {
  // Required for Next.js 16 Cache Components.
  await connection();

  // Only Super Admin can access reports.
  await requireSuperAdmin();

  const query = await searchParams;
  const today = todayInBaghdad();

  // Default to the last seven calendar days.
  const from =
    typeof query.from === "string"
      ? query.from
      : daysBefore(today, 6);

  const to =
    typeof query.to === "string"
      ? query.to
      : today;

  // Validate date range.
  if (!validRange(from, to, today)) {
    return (
      <div className="space-y-4 rounded-2xl border border-red-200 bg-white p-6">
        <h1 className="text-xl font-bold text-slate-900">
          Invalid Report Date Range
        </h1>

        <p className="text-sm text-red-700">
          Select a valid date range of up to
          366 calendar days, ending today or earlier.
        </p>

        <Link
          href="/dashboard/reports"
          className="inline-block rounded-xl bg-emerald-800 px-4 py-3 text-sm font-semibold text-white"
        >
          Reset Report Dates
        </Link>
      </div>
    );
  }

  // Create authenticated Supabase client.
  const supabase = await createClient();

  // ========================================
  // 1. LOAD REPORTS
  // ========================================

  const { data, error } = await supabase.rpc(
    "get_gpp_reports",
    {
      p_from: from,
      p_to: to,
    }
  );

  if (error) {
    console.error("Reports loading error:", {
      code: error.code,
      message: error.message,
    });

    return (
      <div className="rounded-2xl border border-red-200 bg-red-50 p-5 text-sm text-red-700">
        Unable to load reports.
        Check the Step 12 Supabase SQL function.
      </div>
    );
  }

  if (!isReportsData(data)) {
    return (
      <div className="rounded-2xl border border-red-200 bg-red-50 p-5 text-sm text-red-700">
        The database returned an invalid report structure.
      </div>
    );
  }

  // ========================================
  // 2. LOAD CURRENT INVENTORY
  // ========================================

  // This await is INSIDE the async function.
  const { data: stockData, error: stockError } =
    await supabase.rpc("get_gpp_inventory");

  if (stockError || !Array.isArray(stockData)) {
    console.error(
      "Report inventory loading failed:",
      stockError?.message
    );

    return (
      <div className="rounded-2xl border border-red-200 bg-red-50 p-5 text-sm text-red-700">
        Unable to load the inventory overview.
        Check the Step 9 inventory function.
      </div>
    );
  }

  // ========================================
  // 3. FORMAT INVENTORY DATA
  // ========================================

  const inventory: ReportInventoryItem[] =
    stockData.map((entry: unknown) => {
      const row =
        entry && typeof entry === "object"
          ? (entry as Record<string, unknown>)
          : {};

      return {
        id: String(row.food_item_id ?? ""),
        name_ar: String(row.name_ar ?? ""),
        unit: String(row.stock_unit ?? ""),
        remaining: String(row.remaining ?? "0"),
        is_active: row.is_active === true,
        is_low_stock: row.is_low_stock === true,
      };
    });

  // ========================================
  // 4. RENDER REPORTS DASHBOARD
  // ========================================

  return (
    <ReportsDashboard
      data={data}
      from={from}
      to={to}
      today={today}
      inventory={inventory}
    />
  );
}

// ==========================================
// LOADING COMPONENT
// ==========================================

function ReportsLoading() {
  return (
    <div className="space-y-5">
      <div className="h-10 w-64 animate-pulse rounded-xl bg-slate-200" />

      <div className="h-32 animate-pulse rounded-2xl bg-slate-100" />

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {[1, 2, 3, 4].map((item) => (
          <div
            key={item}
            className="h-32 animate-pulse rounded-2xl bg-slate-100"
          />
        ))}
      </div>

      <div className="h-72 animate-pulse rounded-2xl bg-slate-100" />
    </div>
  );
}

// ==========================================
// MAIN REPORTS PAGE
// ==========================================

export default function ReportsPage({
  searchParams,
}: PageProps) {
  return (
    <Suspense fallback={<ReportsLoading />}>
      <ReportsContent searchParams={searchParams} />
    </Suspense>
  );
}
