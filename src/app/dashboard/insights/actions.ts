"use server";

import { requireSuperAdmin } from "@/lib/auth/require-super-admin";
import { createClient } from "@/lib/supabase/server";
import { todayInBaghdad, shiftCalendarDay } from "@/lib/calendar-date";
import { loadAttendanceGroups } from "../monthly-attendance/month-data";
import { dailyInsights } from "./model";
import { loadUsage } from "./load";
import { alertsFor } from "./alerts";

export async function fetchAlerts() {
  await requireSuperAdmin();
  const client = await createClient();
  const today = todayInBaghdad();
  const first = shiftCalendarDay(today, -7);
  const [counts, inventory, report, usage, history] = await Promise.all([
    loadAttendanceGroups(client, first, today),
    client.rpc("get_gpp_inventory"),
    client.rpc("get_gpp_reports", { p_from: today, p_to: today }),
    loadUsage(client, first, today).catch(() => null),
    client
      .from("gpp_change_history")
      .select("staff,service_date")
      .lt("service_date", today)
      .in("operation", ["UPDATE", "DELETE"])
      .order("changed_at", { ascending: false })
      .limit(5),
  ]);
  const data = dailyInsights(today, counts.source, counts.companies, { usage, purchases: null });
  const total = report.data?.summary?.total_visits;
  const alerts = alertsFor(
    today,
    data,
    inventory.data ?? [],
    typeof total === "number" ? total : null,
    history.data ?? [],
  );
  if (inventory.error || report.error || !usage)
    alerts.unshift({
      key: "incomplete",
      label: "Partial check",
      text: "Some checks could not run. Check the source data.",
      href: "/dashboard/operations",
    });
  if (history.error)
    alerts.push({
      key: "history",
      label: "Change history",
      text: "V4 history is unavailable.",
      href: "/dashboard/monthly-attendance",
    });
  return alerts;
}
