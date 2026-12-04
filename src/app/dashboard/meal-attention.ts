import "server-only";

import type { createClient } from "@/lib/supabase/server";
import { meals } from "./monthly-attendance/attendance-rules";
import { loadAttendanceGroups } from "./monthly-attendance/month-data";

export async function loadMealAttention(supabase: Awaited<ReturnType<typeof createClient>>, date: string) {
  const { companies, countFor } = await loadAttendanceGroups(supabase, date, date);
  const groups = companies.flatMap((company) => company.groups.map((group) => ({
    companyId: company.id, groupId: group.id,
  })));
  const unfinished = meals.map((meal) => ({
    meal,
    recordedGroups: groups.filter(({ companyId, groupId }) => countFor(date, meal, companyId, groupId) !== null).length,
  })).filter(({ recordedGroups }) => recordedGroups < groups.length);

  return { expectedGroups: groups.length, unfinished };
}
