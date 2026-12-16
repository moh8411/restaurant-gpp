import "server-only";

import type { createClient } from "@/lib/supabase/server";
import { attendanceChecks, loadAttendanceGroups, mealAttention } from "./monthly-attendance/month-data";

// Use the same weekly read for the chart, today's totals and completeness.
export async function loadDashboardAttendance(
  supabase: Awaited<ReturnType<typeof createClient>>,
  weekStart: string,
  today: string,
) {
  const attendance = await loadAttendanceGroups(supabase, weekStart, today);
  return {
    source: attendance.source,
    groups: attendance.companies,
    progress: mealAttention(attendanceChecks(attendance, today)),
  };
}
