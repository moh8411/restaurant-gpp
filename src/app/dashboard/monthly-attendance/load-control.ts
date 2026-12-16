import "server-only";
import type { createClient } from "@/lib/supabase/server";
import type { Control } from "./control";

export async function loadMonthControl(
  client: Awaited<ReturnType<typeof createClient>>,
  month: string,
): Promise<Control | null> {
  const [year, number] = month.split("-").map(Number);
  const end = new Date(Date.UTC(year, number, 0)).toISOString().slice(0, 10);
  const [status, history] = await Promise.all([
    client
      .from("gpp_month_control")
      .select("locked,reason")
      .eq("month_start", month + "-01")
      .maybeSingle(),
    client
      .from("gpp_change_history")
      .select("id,actor,staff,service_date,changed_at,entity,operation,before_data,after_data")
      .gte("service_date", month + "-01")
      .lte("service_date", end)
      .order("changed_at", { ascending: false })
      .limit(100),
  ]);
  if (status.error || history.error) return null;
  return {
    locked: status.data?.locked === true,
    reason: status.data?.reason ?? "",
    history: history.data ?? [],
  };
}
