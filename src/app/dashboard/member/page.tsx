import { Sunrise, Sun, Moon, Clock3 } from "lucide-react";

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
    label: "Breakfast",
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
    label: "Tomorrow’s breakfast",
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

  const icons = [Sunrise, Sun, Moon, Sunrise];
  return (
    <div className="member-desk">
      <MemberDashboardRefresh nextWindowAt={getNextWindowAt(now, baghdad.minute)} />
      <section className="work-panel" aria-labelledby="member-title">
        <header className="member-current-head" key={"header-" + choice}>
          <div className="member-numbers" aria-live="polite">
            <time dateTime={selectedDate}>{formatDate(selectedDate)}</time>
            <h1 id="member-title">{selectedOption.label}</h1>
            <dl>
              <div><dt>Iraqi</dt><dd>{displayCount(iraqiTotal)}</dd></div>
              <div><dt>Pakistani</dt><dd>{displayCount(pakistaniTotal)}</dd></div>
            </dl>
          </div>
        </header>
        <ul className="meal-ledger" key={"rows-" + choice}>
          {companies.map(company => (
            <li key={company.id}>
              <h2><bdi>{company.name}</bdi></h2>
              <dl>{company.groups.map(group =>
                <div key={group.id}><dt><bdi>{group.name}</bdi></dt><dd>{displayCount(group.count)}</dd></div>
              )}</dl>
            </li>
          ))}
        </ul>
        {!companies.length && <p className="p-5 text-center text-slate-600">No attendance data.</p>}
      </section>
      <nav aria-label="Select meal" className="meal-choices">
        {mealOptions.map(({ label, value }, index) => {
          const Icon = icons[index];
          return <Link key={value} href={"/dashboard/member?meal=" + value} scroll={false}
            aria-current={value === choice ? "page" : undefined}><Icon size={17} />{label}</Link>;
        })}
        <Link href="/dashboard/member" scroll={false} data-active={!requestedChoice} aria-label={requestedChoice ? "Auto" : "Auto, enabled"}
          className="auto-choice"><Clock3 size={17} />Auto</Link>
      </nav>
    </div>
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
