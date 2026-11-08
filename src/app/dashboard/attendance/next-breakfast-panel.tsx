import { connection } from "next/server";
import { Sunrise } from "lucide-react";
import { requireSuperAdmin } from "@/lib/auth/require-super-admin";
import { createClient } from "@/lib/supabase/server";
import { NextBreakfastForm } from "./next-breakfast-form";

function tomorrowInBaghdad() {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: "Asia/Baghdad",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(new Date());
  const part = (type: string) =>
    parts.find((item) => item.type === type)?.value ?? "";
  const today = `${part("year")}-${part("month")}-${part("day")}`;

  const value = new Date(`${today}T12:00:00Z`);
  value.setUTCDate(value.getUTCDate() + 1);
  return value.toISOString().slice(0, 10);
}

export async function NextBreakfastPanel() {
  await connection();
  await requireSuperAdmin();

  const tomorrow = tomorrowInBaghdad();
  const supabase = await createClient();

  const [companiesResult, attendanceResult] = await Promise.all([
    supabase
      .from("companies")
      .select("id,name")
      .eq("is_active", true)
      .order("name"),
    supabase
      .from("meal_attendance")
      .select("company_id,nationality,person_count")
      .eq("attendance_date", tomorrow)
      .eq("meal", "breakfast"),
  ]);

  if (companiesResult.error || attendanceResult.error) {
    console.error(
      "Tomorrow breakfast loading failed:",
      companiesResult.error?.message ?? attendanceResult.error?.message
    );
    return (
      <p className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
        Unable to load tomorrow's Breakfast. Check access and database permissions.
      </p>
    );
  }

  const counts = new Map<string, { iraqi: number | null; pakistani: number | null }>();
  for (const row of attendanceResult.data ?? []) {
    const value = counts.get(row.company_id) ?? { iraqi: null, pakistani: null };
    if (row.nationality === "iraqi") value.iraqi = row.person_count;
    if (row.nationality === "pakistani") value.pakistani = row.person_count;
    counts.set(row.company_id, value);
  }

  const companies = companiesResult.data ?? [];
  const complete = companies.filter((company) => {
    const value = counts.get(company.id);
    return value && value.iraqi !== null && value.pakistani !== null;
  }).length;

  return (
    <section id="next-breakfast" className="scroll-mt-24 space-y-4 rounded-2xl border border-emerald-200 bg-emerald-50/40 p-4 sm:p-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <span className="rounded-xl bg-emerald-100 p-3 text-emerald-800">
            <Sunrise size={24} />
          </span>
          <div>
            <h2 className="text-xl font-bold text-slate-900">Tomorrow — Breakfast</h2>
            <p className="text-sm text-slate-600">
              {tomorrow} · Enter Iraqi and Pakistani counts for each company
            </p>
          </div>
        </div>
        <span className="rounded-full bg-white px-3 py-2 text-sm font-semibold text-emerald-800">
          {complete} / {companies.length} recorded
        </span>
      </div>

      {companies.length === 0 ? (
        <p className="rounded-xl bg-white p-4 text-sm text-slate-600">No active companies found.</p>
      ) : (
        <div className="grid items-start gap-4 lg:grid-cols-2">
          {companies.map((company) => {
            const saved = counts.get(company.id);
            return (
              <NextBreakfastForm
                key={`${company.id}-${tomorrow}`}
                companyId={company.id}
                companyName={company.name}
                date={tomorrow}
                iraqi={saved?.iraqi ?? null}
                pakistani={saved?.pakistani ?? null}
              />
            );
          })}
        </div>
      )}
      <p className="text-xs text-slate-500">
        Only Super Admin can save these values. Members see them in Today Attendance → Next Morning.
      </p>
    </section>
  );
}
