
import { Suspense } from "react";
import { connection } from "next/server";

import { createClient } from "@/lib/supabase/server";
import { requireSuperAdmin } from "@/lib/auth/require-super-admin";
import { NextBreakfastPanel } from "./next-breakfast-panel";
import AttendanceManager, {
  type AttendanceCompany,
  type MealSummary,
} from "./attendance-manager";

type Meal = "breakfast" | "lunch" | "dinner";

type SearchParams = {
  date?: string | string[];
  meal?: string | string[];
};

type AttendancePageProps = {
  searchParams: Promise<SearchParams>;
};

const mealTypes: Meal[] = [
  "breakfast",
  "lunch",
  "dinner",
];

function todayInBaghdad() {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: "Asia/Baghdad",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(new Date());

  const value = (type: string) =>
    parts.find((part) => part.type === type)?.value ?? "";

  return `${value("year")}-${value("month")}-${value("day")}`;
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

async function AttendanceContent({
  searchParams,
}: AttendancePageProps) {
  // Required by Next.js 16 Cache Components.
  await connection();

  // Only Super Admin may access attendance.
  await requireSuperAdmin();

  const query = await searchParams;
  const today = todayInBaghdad();

  const requestedDate =
    typeof query.date === "string"
      ? query.date
      : today;

  const requestedMeal =
    typeof query.meal === "string"
      ? query.meal
      : "breakfast";

  const selectedDate =
    validDate(requestedDate) &&
    requestedDate <= today
      ? requestedDate
      : today;

  const selectedMeal: Meal =
    mealTypes.includes(requestedMeal as Meal)
      ? (requestedMeal as Meal)
      : "breakfast";

  const supabase = await createClient();

  // Load companies and all three meals for
  // the selected date.
  const [companiesResult, attendanceResult] =
    await Promise.all([
      supabase
        .from("companies")
        .select("id, name, is_active")
        .order("name", { ascending: true }),

      supabase
        .from("meal_attendance")
        .select("company_id, meal, nationality, person_count")
        .eq("attendance_date", selectedDate),
    ]);

  if (
    companiesResult.error ||
    attendanceResult.error
  ) {
    console.error("Attendance loading failed:", {
      companies: companiesResult.error?.message,
      attendance: attendanceResult.error?.message,
    });

    return (
      <div className="rounded-2xl border border-red-200 bg-red-50 p-5 text-sm text-red-700">
        Unable to load attendance data.
        Check the Supabase database and permissions.
      </div>
    );
  }

  const companyRows = companiesResult.data ?? [];
  const attendanceRows = attendanceResult.data ?? [];

  // Records for the currently selected meal.
  const selectedRows = attendanceRows.filter(
    (row) => row.meal === selectedMeal
  );

  const recordedCompanyIds = new Set(
    selectedRows.map((row) => row.company_id)
  );

  // Include active companies and inactive ones
  // that have historical records for this meal.
  const companies: AttendanceCompany[] = companyRows
    .filter(
      (company) =>
        company.is_active ||
        recordedCompanyIds.has(company.id)
    )
    .map((company) => {
      const records = selectedRows.filter(
        (row) => row.company_id === company.id
      );

      const iraqi = records.find(
        (row) => row.nationality === "iraqi"
      );

      const pakistani = records.find(
        (row) => row.nationality === "pakistani"
      );

      return {
        id: company.id,
        name: company.name,
        is_active: company.is_active,
        iraqi: Number(iraqi?.person_count ?? 0),
        pakistani: Number(
          pakistani?.person_count ?? 0
        ),
        is_recorded: records.length > 0,
      };
    });

  // Calculate saved totals for all three meals.
  const summaries: MealSummary[] = mealTypes.map(
    (meal) => {
      const mealRows = attendanceRows.filter(
        (row) => row.meal === meal
      );

      const iraqi = mealRows
        .filter((row) => row.nationality === "iraqi")
        .reduce(
          (sum, row) =>
            sum + Number(row.person_count),
          0
        );

      const pakistani = mealRows
        .filter((row) => row.nationality === "pakistani")
        .reduce(
          (sum, row) =>
            sum + Number(row.person_count),
          0
        );

      return {
        meal,
        iraqi,
        pakistani,
        total: iraqi + pakistani,
      };
    }
  );

  return (
    <div className="space-y-6">
      {/* Tomorrow Breakfast — Super Admin */}
      <Suspense
        fallback={
          <div className="rounded-2xl bg-slate-100 p-5">
            Loading tomorrow&apos;s Breakfast...
          </div>
        }
      >
        <NextBreakfastPanel />
      </Suspense>

      {/* Your existing Daily Attendance form */}
      <AttendanceManager
        key={`${selectedDate}-${selectedMeal}`}
        companies={companies}
        summaries={summaries}
        selectedDate={selectedDate}
        selectedMeal={selectedMeal}
        today={today}
      />
    </div>
  );
}

function AttendanceLoading() {
  return (
    <div className="space-y-5">
      <div className="h-10 w-64 animate-pulse rounded-xl bg-slate-200" />

      <div className="h-32 animate-pulse rounded-2xl bg-slate-100" />

      <div className="grid grid-cols-3 gap-3">
        {[1, 2, 3].map((item) => (
          <div
            key={item}
            className="h-28 animate-pulse rounded-2xl bg-slate-100"
          />
        ))}
      </div>

      <div className="h-64 animate-pulse rounded-2xl bg-slate-100" />
    </div>
  );
}

export default function AttendancePage({
  searchParams,
}: AttendancePageProps) {
  return (
    <Suspense fallback={<AttendanceLoading />}>
      <AttendanceContent searchParams={searchParams} />
    </Suspense>
  );
}
