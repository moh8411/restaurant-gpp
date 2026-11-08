import { Suspense } from "react";
import { connection } from "next/server";
import { redirect } from "next/navigation";
import {
  AlertCircle,
  Building2,
  CalendarDays,
  CheckCircle2,
  Clock3,
  LockKeyhole,
  Moon,
  Sun,
  Sunrise,
  UsersRound,
  UtensilsCrossed,
  type LucideIcon,
} from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { MemberDashboardRefresh } from "./member-dashboard-refresh";

type Meal = "breakfast" | "lunch" | "dinner";
type AttendanceRow = {
  attendance_date: string;
  meal: Meal;
  company_id: string;
  company_name: string;
  iraqi: number | null;
  pakistani: number | null;
};

type TimeWindow = {
  meal: Meal;
  date: string;
  title: string;
  window: string;
  theme: string;
  icon: LucideIcon;
};

// All dates and times are evaluated on the server in Baghdad time.
function baghdadNow(now: Date) {
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Asia/Baghdad",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).formatToParts(now);

  const part = (type: string) =>
    parts.find((item) => item.type === type)?.value ?? "";

  return {
    today: `${part("year")}-${part("month")}-${part("day")}`,
    minuteOfDay: Number(part("hour")) * 60 + Number(part("minute")),
    clock: new Intl.DateTimeFormat("en-US", {
      timeZone: "Asia/Baghdad",
      hour: "numeric",
      minute: "2-digit",
      hour12: true,
    }).format(now),
  };
}

function addOneDay(date: string) {
  const [year, month, day] = date.split("-").map(Number);
  return new Date(Date.UTC(year, month - 1, day + 1))
    .toISOString()
    .slice(0, 10);
}

function formatDate(date: string) {
  return new Intl.DateTimeFormat("en-GB", {
    weekday: "short",
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  }).format(new Date(`${date}T12:00:00Z`));
}

function chooseWindow(today: string, minuteOfDay: number): TimeWindow {
  if (minuteOfDay >= 19 * 60 || minuteOfDay < 6 * 60) {
    // Before midnight: tomorrow morning. After midnight: this morning.
    const date = minuteOfDay >= 19 * 60 ? addOneDay(today) : today;
    return {
      meal: "breakfast",
      date,
      title: "Next Morning Breakfast Attendance",
      window: "7:00 PM – 6:00 AM",
      theme: "bg-blue-50 text-blue-900",
      icon: Sunrise,
    };
  }

  if (minuteOfDay < 11 * 60) {
    return {
      meal: "lunch",
      date: today,
      title: "Today Lunch Attendance",
      window: "6:00 AM – 11:00 AM",
      theme: "bg-emerald-50 text-emerald-900",
      icon: Sun,
    };
  }

  return {
    meal: "dinner",
    date: today,
    title: "Today Dinner Attendance",
    window: "11:00 AM – 7:00 PM",
    theme: "bg-orange-50 text-orange-900",
    icon: UtensilsCrossed,
  };
}

function numberOrDash(value: number | null) {
  return value === null ? "—" : value.toLocaleString("en-US");
}

function Metric({
  label,
  number,
  icon: Icon,
  theme,
}: {
  label: string;
  number: number | null;
  icon: LucideIcon;
  theme: string;
}) {
  return (
    <div className="flex items-center gap-4 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5">
      <span className={`rounded-2xl p-3 ${theme}`}>
        <Icon size={25} />
      </span>
      <div>
        <p className="text-sm font-semibold text-slate-500">{label}</p>
        <p className="mt-1 text-3xl font-bold tabular-nums text-slate-950">
          {numberOrDash(number)}
        </p>
      </div>
    </div>
  );
}

async function MemberDashboardContent() {
  // Dynamic request-time rendering for the Baghdad clock and daily data.
  await connection();

  const supabase = await createClient();
  const { data: auth, error: authError } = await supabase.auth.getUser();
  if (authError || !auth.user) redirect("/login");

  // Enforce Member-only access on the server, not just in the menu.
  const { data: profile, error: profileError } = await supabase
    .from("profiles")
    .select("role, is_active")
    .eq("id", auth.user.id)
    .maybeSingle();

  if (profileError) {
    console.error("Member dashboard profile error:", profileError.message);
    return (
      <p className="rounded-xl border border-red-200 bg-red-50 p-5 text-red-800">
        Unable to verify your account. Check profile permissions.
      </p>
    );
  }
  if (!profile?.is_active) redirect("/login");
  if (profile.role !== "member") redirect("/dashboard");

  const current = baghdadNow(new Date());
  const selected = chooseWindow(current.today, current.minuteOfDay);

  // Existing read-only RPC already used by /dashboard/today-attendance.
  // It returns today's Breakfast/Lunch/Dinner and tomorrow's Breakfast.
  const { data, error } = await supabase.rpc("get_gpp_member_attendance");
  if (error || !Array.isArray(data)) {
    console.error("Member dashboard attendance error:", error?.message);
    return (
      <div className="rounded-2xl border border-red-200 bg-red-50 p-5 text-sm text-red-800">
        Unable to load attendance. Confirm that the existing
        get_gpp_member_attendance function is working in Supabase.
      </div>
    );
  }

  const rows = (data as AttendanceRow[]).filter(
    (row) => row.attendance_date === selected.date && row.meal === selected.meal
  );

  const anyIraqi = rows.some((row) => row.iraqi !== null);
  const anyPakistani = rows.some((row) => row.pakistani !== null);
  const incomplete = rows.some(
    (row) => row.iraqi === null || row.pakistani === null
  );

  const iraqi = anyIraqi
    ? rows.reduce((sum, row) => sum + (row.iraqi ?? 0), 0)
    : null;
  const pakistani = anyPakistani
    ? rows.reduce((sum, row) => sum + (row.pakistani ?? 0), 0)
    : null;
  const grandTotal = iraqi === null && pakistani === null
    ? null
    : (iraqi ?? 0) + (pakistani ?? 0);

  const Icon = selected.icon;
  const timeRules = [
    { title: "7 PM – 6 AM", label: "Next Morning Breakfast", icon: Sunrise, meal: "breakfast" },
    { title: "6 AM – 11 AM", label: "Today Lunch", icon: Sun, meal: "lunch" },
    { title: "11 AM – 7 PM", label: "Today Dinner", icon: Moon, meal: "dinner" },
  ] as const;

  return (
    <div className="space-y-6 pb-3">
      <MemberDashboardRefresh />

      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="text-sm font-bold uppercase tracking-wide text-emerald-700">
            Restaurant GPP · Member
          </p>
          <h1 className="mt-1 text-2xl font-extrabold text-slate-950 sm:text-3xl">
            Member Dashboard
          </h1>
          <p className="mt-2 text-sm text-slate-500">
            The next meal's attendance, selected automatically using Baghdad time.
          </p>
        </div>
        <div className="flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm font-semibold text-slate-700 shadow-sm">
          <Clock3 size={18} className="text-emerald-700" />
          {current.clock} · Baghdad
        </div>
      </div>

      <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
        <div className={`flex flex-wrap items-center gap-4 p-5 sm:p-6 ${selected.theme}`}>
          <span className="rounded-2xl bg-white/75 p-3">
            <Icon size={35} strokeWidth={1.8} />
          </span>
          <div className="flex-1">
            <p className="text-xs font-bold uppercase tracking-wide opacity-75">
              Next Meal · View Only
            </p>
            <h2 className="mt-1 text-xl font-extrabold sm:text-2xl">
              {selected.title}
            </h2>
            <div className="mt-2 flex flex-wrap gap-x-5 gap-y-1 text-sm font-semibold">
              <span className="inline-flex items-center gap-2">
                <CalendarDays size={16} /> {formatDate(selected.date)}
              </span>
              <span className="inline-flex items-center gap-2">
                <Clock3 size={16} /> {selected.window}
              </span>
            </div>
          </div>
        </div>

        <div className="grid gap-3 p-4 sm:grid-cols-3 sm:p-5">
          <Metric label="Iraqi" number={iraqi} icon={UsersRound} theme="bg-blue-50 text-blue-700" />
          <Metric label="Pakistani" number={pakistani} icon={UsersRound} theme="bg-emerald-50 text-emerald-700" />
          <Metric label="Grand Total" number={grandTotal} icon={CheckCircle2} theme="bg-violet-50 text-violet-700" />
        </div>

        {incomplete && (
          <div className="mx-4 mb-4 flex items-start gap-2 rounded-xl border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900 sm:mx-5">
            <AlertCircle size={18} className="mt-0.5 shrink-0" />
            Some attendance is not recorded. The summary includes saved counts only; missing values are not zero.
          </div>
        )}
      </section>

      <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
        <div className="border-b border-slate-100 px-5 py-4">
          <h3 className="text-lg font-bold text-slate-900">
            Attendance by Company
          </h3>
          <p className="mt-1 text-sm text-slate-500">
            {selected.title} · {formatDate(selected.date)}
          </p>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[460px] border-collapse text-sm">
            <thead className="bg-emerald-50 text-slate-800">
              <tr>
                <th scope="col" className="px-5 py-3 text-left">Company</th>
                <th scope="col" className="px-3 py-3 text-center">Iraqi</th>
                <th scope="col" className="px-3 py-3 text-center">Pakistani</th>
                <th scope="col" className="px-4 py-3 text-center">Total</th>
              </tr>
            </thead>
            <tbody>
              {rows.length === 0 ? (
                <tr>
                  <td colSpan={4} className="px-5 py-8 text-center text-slate-500">
                    No active companies were found.
                  </td>
                </tr>
              ) : rows.map((row) => {
                const total = row.iraqi !== null && row.pakistani !== null
                  ? row.iraqi + row.pakistani
                  : null;
                const status = total !== null
                  ? "Recorded"
                  : row.iraqi !== null || row.pakistani !== null
                    ? "Partially recorded"
                    : "Not recorded";
                return (
                  <tr key={row.company_id} className="border-t border-slate-100">
                    <th scope="row" className="px-5 py-4 text-left font-semibold text-slate-900">
                      <span className="inline-flex items-center gap-2">
                        <Building2 size={17} className="text-emerald-700" />
                        {row.company_name}
                      </span>
                      {status !== "Recorded" && (
                        <span className="mt-1 block text-xs font-normal text-amber-700">
                          {status}
                        </span>
                      )}
                    </th>
                    <td className="px-3 py-4 text-center tabular-nums">{numberOrDash(row.iraqi)}</td>
                    <td className="px-3 py-4 text-center tabular-nums">{numberOrDash(row.pakistani)}</td>
                    <td className="bg-emerald-50/70 px-4 py-4 text-center font-bold tabular-nums text-emerald-900">
                      {numberOrDash(total)}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>

      <div className="grid gap-3 md:grid-cols-3">
        {timeRules.map(({ title, label, icon: RuleIcon, meal }) => (
          <div
            key={title}
            className={`flex items-center gap-3 rounded-xl border p-4 text-sm ${
              selected.meal === meal
                ? "border-emerald-300 bg-emerald-50 font-semibold text-emerald-900"
                : "border-slate-200 bg-white text-slate-600"
            }`}
          >
            <RuleIcon size={22} className="shrink-0" />
            <div>
              <p className="font-bold">{title}</p>
              <p className="mt-0.5">{label}</p>
            </div>
          </div>
        ))}
      </div>

      <p className="flex items-start gap-2 text-xs text-slate-500">
        <LockKeyhole size={15} className="mt-0.5 shrink-0" />
        Read only. Only saved attendance is shown. The dashboard refreshes automatically every minute.
        Members cannot enter, edit, or delete attendance.
      </p>
    </div>
  );
}

function Loading() {
  return (
    <div className="space-y-4">
      <div className="h-12 w-72 animate-pulse rounded-xl bg-slate-200" />
      <div className="h-36 animate-pulse rounded-2xl bg-slate-100" />
      <div className="h-60 animate-pulse rounded-2xl bg-slate-100" />
    </div>
  );
}

export default function MemberDashboardPage() {
  return (
    <Suspense fallback={<Loading />}>
      <MemberDashboardContent />
    </Suspense>
  );
}
