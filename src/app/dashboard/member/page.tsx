
import { Suspense } from "react";
import Link from "next/link";
import { connection } from "next/server";
import { redirect } from "next/navigation";

import { createClient } from "@/lib/supabase/server";
import { MemberDashboardRefresh } from "./member-dashboard-refresh";

type Meal = "breakfast" | "lunch" | "dinner";

type Choice =
  | "breakfast-today"
  | "lunch"
  | "dinner"
  | "breakfast-tomorrow";

type AttendanceRow = {
  company_id: string;
  company_name: string;
  category_id: string;
  category_name: string;
  head_count: number | null;
};

type Group = {
  id: string;
  name: string;
  count: number | null;
};

type Company = {
  id: string;
  name: string;
  groups: Group[];
};

type MealOption = {
  value: Choice;
  label: string;
};

const mealOptions: MealOption[] = [
  {
    value: "breakfast-today",
    label: "Today Breakfast",
  },
  {
    value: "lunch",
    label: "Lunch",
  },
  {
    value: "dinner",
    label: "Dinner",
  },
  {
    value: "breakfast-tomorrow",
    label: "Tomorrow Breakfast",
  },
];

// -------------------------------------------
// Baghdad date and time
// -------------------------------------------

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

  const get = (type: string) =>
    parts.find((part) => part.type === type)?.value ?? "";

  return {
    date: `${get("year")}-${get("month")}-${get("day")}`,
    minute:
      Number(get("hour")) * 60 +
      Number(get("minute")),
  };
}

function addDay(date: string) {
  const [year, month, day] = date
    .split("-")
    .map(Number);

  return new Date(
    Date.UTC(year, month - 1, day + 1)
  )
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

function displayCount(value: number | null) {
  return value === null
    ? "—"
    : value.toLocaleString("en-US");
}

// -------------------------------------------
// Automatically select meal
// -------------------------------------------

function getAutoChoice(minute: number): Choice {
  if (minute >= 19 * 60) {
    return "breakfast-tomorrow";
  }

  if (minute < 6 * 60) {
    return "breakfast-today";
  }

  if (minute < 11 * 60) {
    return "lunch";
  }

  return "dinner";
}

// Next meal transition for auto refresh
function getNextWindowAt(
  now: Date,
  minute: number
) {
  const nextMinute =
    minute >= 19 * 60
      ? 30 * 60
      : minute < 6 * 60
        ? 6 * 60
        : minute < 11 * 60
          ? 11 * 60
          : 19 * 60;

  const millisecondsIntoMinute =
    now.getUTCSeconds() * 1000 +
    now.getUTCMilliseconds();

  return (
    now.getTime() +
    (nextMinute - minute) * 60_000 -
    millisecondsIntoMinute
  );
}

// -------------------------------------------
// Sum a group across all companies
// -------------------------------------------

function sumCategory(
  companies: Company[],
  categoryName: string
): number | null {
  let total = 0;
  let hasRecordedValue = false;

  for (const company of companies) {
    for (const group of company.groups) {
      if (
        group.name.trim().toLowerCase() ===
          categoryName.toLowerCase() &&
        group.count !== null
      ) {
        total += group.count;
        hasRecordedValue = true;
      }
    }
  }

  return hasRecordedValue ? total : null;
}

// -------------------------------------------
// Member Dashboard
// -------------------------------------------

async function MemberContent({
  searchParams,
}: {
  searchParams: Promise<{ meal?: string }>;
}) {
  await connection();

  const params = await searchParams;
  const supabase = await createClient();

  // Check authentication
  const {
    data: auth,
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !auth.user) {
    redirect("/login");
  }

  // Check Member permissions
  const {
    data: profile,
    error: profileError,
  } = await supabase
    .from("profiles")
    .select("role, is_active")
    .eq("id", auth.user.id)
    .maybeSingle();

  if (profileError) {
    console.error(
      "Member profile error:",
      profileError.message
    );

    return (
      <p className="p-3 text-sm text-red-700">
        Unable to verify account.
      </p>
    );
  }

  if (!profile?.is_active) {
    redirect("/login");
  }

  if (profile.role !== "member") {
    redirect("/dashboard");
  }

  // Baghdad time
  const now = new Date();
  const baghdad = baghdadNow(now);

  const autoChoice = getAutoChoice(
    baghdad.minute
  );

  // Manually selected meal
  const requestedChoice = mealOptions.find(
    (option) => option.value === params.meal
  )?.value;

  const choice = requestedChoice ?? autoChoice;

  const selectedOption = mealOptions.find(
    (option) => option.value === choice
  )!;

  const selectedDate =
    choice === "breakfast-tomorrow"
      ? addDay(baghdad.date)
      : baghdad.date;

  const selectedMeal: Meal =
    choice.startsWith("breakfast")
      ? "breakfast"
      : choice === "lunch"
        ? "lunch"
        : "dinner";

  // -------------------------------------------
  // Read attendance from new Supabase table
  // -------------------------------------------

  const { data, error } = await supabase.rpc(
    "get_gpp_member_group_attendance",
    {
      p_attendance_date: selectedDate,
      p_meal: selectedMeal,
    }
  );

  if (error || !Array.isArray(data)) {
    console.error(
      "Member attendance error:",
      error?.message
    );

    return (
      <p className="p-3 text-sm text-red-700">
        Unable to load attendance.
      </p>
    );
  }

  // -------------------------------------------
  // Group attendance by company
  // -------------------------------------------

  const companyMap = new Map<string, Company>();

  for (const row of data as AttendanceRow[]) {
    let company = companyMap.get(row.company_id);

    if (!company) {
      company = {
        id: row.company_id,
        name: row.company_name,
        groups: [],
      };

      companyMap.set(
        row.company_id,
        company
      );
    }

    company.groups.push({
      id: row.category_id,
      name: row.category_name,
      count: row.head_count,
    });
  }

  const companies = [...companyMap.values()].sort(
    (a, b) => a.name.localeCompare(b.name)
  );

  // Show Iraqi, Pakistani first.
  // Other active groups follow alphabetically.
  const groupPriority = (name: string) => {
    const value = name.trim().toLowerCase();

    if (value === "iraqi") return 0;
    if (value === "pakistani") return 1;

    return 2;
  };

  for (const company of companies) {
    company.groups.sort((a, b) => {
      const priority =
        groupPriority(a.name) -
        groupPriority(b.name);

      return priority !== 0
        ? priority
        : a.name.localeCompare(b.name);
    });
  }

  // Iraqi and Pakistani totals
  const iraqiTotal = sumCategory(
    companies,
    "Iraqi"
  );

  const pakistaniTotal = sumCategory(
    companies,
    "Pakistani"
  );

  // -------------------------------------------
  // Page design
  // -------------------------------------------

  return (
    <main className="mx-auto w-full max-w-5xl min-w-0 space-y-3 pb-6">

      <MemberDashboardRefresh
        nextWindowAt={getNextWindowAt(
          now,
          baghdad.minute
        )}
      />

      {/* Meal header and totals */}
      <header className="rounded-xl bg-emerald-950 p-3 text-white sm:p-4">

        <h1 className="text-lg font-bold sm:text-xl">
          {selectedOption.label}
        </h1>

        <p className="mt-1 text-xs text-emerald-100">
          {formatDate(selectedDate)}
        </p>

        {/* Iraqi and Pakistani summary */}
        <div className="mt-3 grid grid-cols-2 gap-2">

          <div className="rounded-lg bg-white px-3 py-2 text-slate-900">
            <p className="text-xs font-medium text-slate-500">
              Iraqi
            </p>

            <p className="mt-1 text-2xl font-extrabold tabular-nums">
              {displayCount(iraqiTotal)}
            </p>
          </div>

          <div className="rounded-lg bg-white px-3 py-2 text-slate-900">
            <p className="text-xs font-medium text-slate-500">
              Pakistani
            </p>

            <p className="mt-1 text-2xl font-extrabold tabular-nums">
              {displayCount(pakistaniTotal)}
            </p>
          </div>

        </div>
      </header>

      {/* ----------------------------------- */}
      {/* COMPACT HORIZONTAL COMPANY CARDS    */}
      {/* ----------------------------------- */}

      <section className="space-y-2">

        {companies.map((company) => (
          <article
            key={company.id}
            className="flex min-w-0 items-center gap-3 rounded-xl border border-slate-200 bg-white px-3 py-2.5 shadow-sm sm:gap-4"
          >

            {/* Company name */}
            <h2
              className="w-16 shrink-0 break-words text-sm font-bold text-emerald-900 sm:w-28"
              title={company.name}
            >
              {company.name}
            </h2>

            {/* Horizontal attendance groups */}
            <div className="min-w-0 flex-1 overflow-x-auto">

              <div className="flex w-max min-w-full items-center gap-2">

                {company.groups.map((group) => (
                  <div
                    key={group.id}
                    className="inline-flex shrink-0 items-center gap-2 rounded-lg bg-slate-50 px-3 py-2"
                  >

                    <span className="text-xs font-medium text-slate-500">
                      {group.name}
                    </span>

                    <strong
                      className={`text-base font-bold tabular-nums ${
                        group.count === null
                          ? "text-slate-400"
                          : "text-slate-900"
                      }`}
                    >
                      {displayCount(group.count)}
                    </strong>

                  </div>
                ))}

              </div>
            </div>

          </article>
        ))}

        {companies.length === 0 && (
          <p className="py-4 text-center text-sm text-slate-500">
            No attendance data.
          </p>
        )}

      </section>

      {/* ----------------------------------- */}
      {/* MEAL SELECTION AT BOTTOM            */}
      {/* ----------------------------------- */}

      <nav
        aria-label="Select meal"
        className="space-y-2 pt-2"
      >

        <div className="flex items-center justify-between">

          <h2 className="text-sm font-semibold text-slate-800">
            Select Meal
          </h2>

          <Link
            href="/dashboard/member"
            className={`rounded-lg px-3 py-1.5 text-xs font-semibold ${
              !requestedChoice
                ? "bg-emerald-100 text-emerald-800"
                : "text-emerald-700 hover:bg-emerald-50"
            }`}
          >
            Auto
          </Link>

        </div>

        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">

          {mealOptions.map((option) => {
            const active = choice === option.value;

            return (
              <Link
                key={option.value}
                href={`/dashboard/member?meal=${option.value}`}
                aria-current={
                  active ? "page" : undefined
                }
                className={`flex min-h-10 items-center justify-center rounded-lg border px-2 py-2 text-center text-xs font-semibold transition ${
                  active
                    ? "border-emerald-800 bg-emerald-800 text-white"
                    : "border-slate-200 bg-white text-slate-700 hover:border-emerald-400"
                }`}
              >
                {option.label}
              </Link>
            );
          })}

        </div>

      </nav>

    </main>
  );
}

// -------------------------------------------
// Loading
// -------------------------------------------

function Loading() {
  return (
    <div className="space-y-3 animate-pulse">
      <div className="h-32 rounded-xl bg-slate-200" />

      <div className="h-14 rounded-xl bg-slate-100" />
      <div className="h-14 rounded-xl bg-slate-100" />
      <div className="h-14 rounded-xl bg-slate-100" />
    </div>
  );
}

// -------------------------------------------
// Main page
// -------------------------------------------

export default function MemberDashboardPage({
  searchParams,
}: {
  searchParams: Promise<{ meal?: string }>;
}) {
  return (
    <Suspense fallback={<Loading />}>
      <MemberContent searchParams={searchParams} />
    </Suspense>
  );
}
