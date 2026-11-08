import { Suspense } from "react";
import { connection } from "next/server";
import { redirect } from "next/navigation";
import {
  Building2,
  CalendarDays,
  CheckCircle2,
  Clock3,
  LockKeyhole,
  Moon,
  Sun,
  Sunrise,
  UsersRound,
  type LucideIcon,
} from "lucide-react";
import { createClient } from "@/lib/supabase/server";

type Meal = "breakfast" | "lunch" | "dinner";

type AttendanceRow = {
  attendance_date: string;
  meal: Meal;
  company_id: string;
  company_name: string;
  iraqi: number | null;
  pakistani: number | null;
};

type MealCardProps = {
  title: string;
  date: string;
  icon: LucideIcon;
  theme: string;
  rows: AttendanceRow[];
  tomorrow?: boolean;
};

function todayInBaghdad(): string {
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

function nextDate(date: string): string {
  const [year, month, day] = date.split("-").map(Number);
  return new Date(Date.UTC(year, month - 1, day + 1))
    .toISOString()
    .slice(0, 10);
}

function prettyDate(date: string): string {
  return new Intl.DateTimeFormat("en-GB", {
    weekday: "short",
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  }).format(new Date(`${date}T12:00:00Z`));
}

function numberOrDash(value: number | null): string {
  return value === null ? "—" : value.toLocaleString("en-US");
}

function recordStatus(row: AttendanceRow): "Recorded" | "Partial" | "Not recorded" {
  if (row.iraqi !== null && row.pakistani !== null) return "Recorded";
  if (row.iraqi !== null || row.pakistani !== null) return "Partial";
  return "Not recorded";
}

function MetricCard({
  label,
  value,
  icon: Icon,
  theme,
}: {
  label: string;
  value: number;
  icon: LucideIcon;
  theme: string;
}) {
  return (
    <div className="flex items-center gap-4 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5">
      <span className={`rounded-2xl p-3 ${theme}`}>
        <Icon size={24} />
      </span>
      <div>
        <p className="text-sm font-medium text-slate-500">{label}</p>
        <p className="mt-1 text-2xl font-bold tabular-nums text-slate-950 sm:text-3xl">
          {value.toLocaleString("en-US")}
        </p>
      </div>
    </div>
  );
}

function MealCard({ title, date, icon: Icon, theme, rows, tomorrow = false }: MealCardProps) {
  return (
    <section
      className={`overflow-hidden rounded-2xl border bg-white p-3 shadow-sm sm:p-4 ${
        tomorrow ? "border-emerald-400" : "border-slate-200"
      }`}
    >
      <div className="flex flex-col gap-3 md:flex-row md:items-stretch">
        <div className={`flex items-center gap-3 rounded-xl p-4 md:w-52 md:shrink-0 md:flex-col md:justify-center md:gap-2 md:text-center ${theme}`}>
          <Icon size={30} strokeWidth={2} />
          <div>
            <h2 className="font-bold text-slate-950 md:text-lg">{title}</h2>
            <p className="mt-1 text-xs font-medium text-slate-700">{prettyDate(date)}</p>
          </div>
        </div>

        <div className="min-w-0 flex-1 overflow-x-auto">
          <table className="w-full min-w-[460px] border-separate border-spacing-0 text-sm">
            <thead>
              <tr className="bg-emerald-50 text-slate-800">
                <th scope="col" className="rounded-tl-lg px-4 py-3 text-left">Company</th>
                <th scope="col" className="px-3 py-3 text-center">Iraqi</th>
                <th scope="col" className="px-3 py-3 text-center">Pakistani</th>
                <th scope="col" className="rounded-tr-lg px-3 py-3 text-center">Total</th>
              </tr>
            </thead>
            <tbody>
              {rows.length === 0 ? (
                <tr>
                  <td colSpan={4} className="px-4 py-7 text-center text-sm text-slate-500">
                    No active companies found.
                  </td>
                </tr>
              ) : (
                rows.map((row) => {
                  const status = recordStatus(row);
                  const total =
                    status === "Recorded" ? row.iraqi! + row.pakistani! : null;

                  return (
                    <tr key={`${row.attendance_date}-${row.meal}-${row.company_id}`}>
                      <th scope="row" className="border-b border-slate-100 px-4 py-3 text-left">
                        <span className="flex items-center gap-2 font-semibold text-slate-900">
                          <Building2 size={17} className="shrink-0 text-emerald-700" />
                          {row.company_name}
                        </span>
                        {status !== "Recorded" && (
                          <span className="mt-1 block pl-6 text-xs text-amber-700">
                            {status}
                          </span>
                        )}
                      </th>
                      <td className="border-b border-slate-100 px-3 py-3 text-center tabular-nums text-slate-800">
                        {numberOrDash(row.iraqi)}
                      </td>
                      <td className="border-b border-slate-100 px-3 py-3 text-center tabular-nums text-slate-800">
                        {numberOrDash(row.pakistani)}
                      </td>
                      <td className="border-b border-slate-100 bg-emerald-50/70 px-3 py-3 text-center font-bold tabular-nums text-emerald-950">
                        {numberOrDash(total)}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
    </section>
  );
}

async function TodayAttendanceContent() {
  // Request-time rendering prevents the page being prerendered with stale dates.
  await connection();

  const supabase = await createClient();
  const { data: authData, error: authError } = await supabase.auth.getUser();
  if (authError || !authData.user) redirect("/login");

  // This RPC authorizes active members and Super Admins and only exposes
  // today + tomorrow Breakfast. No attendance write permission is granted.
  const { data, error } = await supabase.rpc("get_gpp_member_attendance");
  if (error || !Array.isArray(data)) {
    console.error("Today Attendance RPC error:", error?.message);
    return (
      <div className="rounded-2xl border border-red-200 bg-red-50 p-5 text-sm text-red-800">
        Unable to load attendance. Run the Today Attendance SQL migration and
        confirm the signed-in account is active.
      </div>
    );
  }

  const rows = data as AttendanceRow[];
  const today = todayInBaghdad();
  const tomorrow = nextDate(today);

  const todayRows = rows.filter((row) => row.attendance_date === today);
  const iraqi = todayRows.reduce((sum, row) => sum + (row.iraqi ?? 0), 0);
  const pakistani = todayRows.reduce((sum, row) => sum + (row.pakistani ?? 0), 0);
  const incomplete = todayRows.some(
    (row) => row.iraqi === null || row.pakistani === null,
  );

  const todayMeals: Array<{
    meal: Meal;
    title: string;
    icon: LucideIcon;
    theme: string;
  }> = [
    { meal: "breakfast", title: "Breakfast", icon: Sunrise, theme: "bg-amber-50 text-amber-700" },
    { meal: "lunch", title: "Lunch", icon: Sun, theme: "bg-sky-50 text-sky-700" },
    { meal: "dinner", title: "Dinner", icon: Moon, theme: "bg-violet-50 text-violet-700" },
  ];

  return (
    <div className="space-y-5 pb-3">
      <header className="flex flex-wrap items-start justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="rounded-2xl bg-emerald-800 p-3 text-white">
            <CalendarDays size={27} />
          </div>
          <div>
            <h1 className="text-2xl font-bold text-slate-950 sm:text-3xl">
              Today Attendance <span className="text-base font-semibold text-emerald-700">(View Only)</span>
            </h1>
            <p className="mt-1 text-sm text-slate-500">
              Attendance recorded today and tomorrow morning, by company and meal.
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-white px-4 py-3 text-sm font-semibold text-slate-800">
          <CalendarDays size={18} className="text-emerald-700" />
          {prettyDate(today)}
        </div>
      </header>

      <div className="grid gap-3 sm:grid-cols-3">
        <MetricCard label="Total Iraqi · Today" value={iraqi} icon={UsersRound} theme="bg-emerald-50 text-emerald-700" />
        <MetricCard label="Total Pakistani · Today" value={pakistani} icon={UsersRound} theme="bg-sky-50 text-sky-700" />
        <MetricCard label="Grand Total · Today" value={iraqi + pakistani} icon={CheckCircle2} theme="bg-violet-50 text-violet-700" />
      </div>

      {incomplete && (
        <div className="flex items-start gap-2 rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900">
          <Clock3 size={17} className="shrink-0" />
          Totals include saved counts only. Missing attendance is not counted as zero.
        </div>
      )}

      <div className="space-y-4">
        {todayMeals.map((config) => (
          <MealCard
            key={config.meal}
            title={config.title}
            date={today}
            icon={config.icon}
            theme={config.theme}
            rows={todayRows.filter((row) => row.meal === config.meal)}
          />
        ))}

        <MealCard
          title="Next Morning — Breakfast"
          date={tomorrow}
          icon={Sunrise}
          theme="bg-emerald-50 text-emerald-700"
          rows={rows.filter(
            (row) => row.attendance_date === tomorrow && row.meal === "breakfast",
          )}
          tomorrow
        />
      </div>

      <p className="flex items-center gap-2 text-xs text-slate-500">
        <LockKeyhole size={15} />
        View only. Members cannot enter or modify attendance. Tomorrow morning
        shows actual saved data, never automatic or copied counts.
      </p>
    </div>
  );
}

function Loading() {
  return (
    <div className="space-y-4">
      <div className="h-16 w-72 animate-pulse rounded-xl bg-slate-200" />
      <div className="grid gap-3 sm:grid-cols-3">
        {[1, 2, 3].map((item) => (
          <div key={item} className="h-28 animate-pulse rounded-xl bg-slate-100" />
        ))}
      </div>
      {[1, 2, 3, 4].map((item) => (
        <div key={item} className="h-40 animate-pulse rounded-xl bg-slate-100" />
      ))}
    </div>
  );
}

export default function TodayAttendancePage() {
  return (
    <Suspense fallback={<Loading />}>
      <TodayAttendanceContent />
    </Suspense>
  );
}
