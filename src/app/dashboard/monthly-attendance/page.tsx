import { Suspense } from "react";
import { connection } from "next/server";
import { redirect } from "next/navigation";

import { createClient } from "@/lib/supabase/server";

import MonthlyMealAttendance, {
  type CompanyColumn,
  type MealRow,
} from "./monthly-meal-attendance";
export const instant = false;
function formatMonthLabel(date: Date) {
  return date.toLocaleDateString("en-US", {
    month: "long",
    year: "numeric",
  });
}

function getMonthData(monthParam?: string) {
  const now = new Date();

  const value =
    monthParam && /^\d{4}-\d{2}$/.test(monthParam)
      ? monthParam
      : `${now.getFullYear()}-${String(
          now.getMonth() + 1
        ).padStart(2, "0")}`;

  const year = Number(value.slice(0, 4));
  const monthIndex = Number(value.slice(5, 7)) - 1;

  const firstDay = new Date(year, monthIndex, 1);
  const lastDay = new Date(year, monthIndex + 1, 0);

  const prev = new Date(year, monthIndex - 1, 1);
  const next = new Date(year, monthIndex + 1, 1);

  return {
    monthValue: value,
    monthLabel: formatMonthLabel(firstDay),
    firstDay,
    lastDay,
    prevMonthValue: `${prev.getFullYear()}-${String(
      prev.getMonth() + 1
    ).padStart(2, "0")}`,
    nextMonthValue: `${next.getFullYear()}-${String(
      next.getMonth() + 1
    ).padStart(2, "0")}`,
  };
}

function dateToString(date: Date) {
  return `${date.getFullYear()}-${String(
    date.getMonth() + 1
  ).padStart(2, "0")}-${String(date.getDate()).padStart(
    2,
    "0"
  )}`;
}

function formatDateLabel(date: Date) {
  return date.toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
    weekday: "short",
  });
}

function monthlyLoading() {
  return (
    <div className="space-y-4">
      <div className="h-28 animate-pulse rounded-2xl bg-slate-200" />
      <div className="grid gap-4 md:grid-cols-3">
        <div className="h-24 animate-pulse rounded-2xl bg-slate-100" />
        <div className="h-24 animate-pulse rounded-2xl bg-slate-100" />
        <div className="h-24 animate-pulse rounded-2xl bg-slate-100" />
      </div>
      <div className="h-[500px] animate-pulse rounded-2xl bg-slate-100" />
    </div>
  );
}

async function MonthlyPageContent({
  searchParams,
}: {
  searchParams?: Promise<{ month?: string }>;
}) {
  await connection();

  const params = (await searchParams) ?? {};
  const {
    monthValue,
    monthLabel,
    firstDay,
    lastDay,
    prevMonthValue,
    nextMonthValue,
  } = getMonthData(params.month);

  const supabase = await createClient();

  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    redirect("/login");
  }

  const { data: profile, error: profileError } =
    await supabase
      .from("profiles")
      .select("role, is_active")
      .eq("id", user.id)
      .maybeSingle();

  if (
    profileError ||
    !profile?.is_active ||
    profile.role !== "super_admin"
  ) {
    redirect("/dashboard/member");
  }

  const [
    companiesResult,
    categoriesResult,
    assignmentsResult,
    countsResult,
  ] = await Promise.all([
    supabase
      .from("companies")
      .select("id, name, is_active")
      .eq("is_active", true)
      .order("name"),

    supabase
      .from("gpp_attendance_categories")
      .select("id, name")
      .order("name"),

    supabase
      .from("gpp_company_attendance_categories")
      .select("company_id, category_id, is_enabled")
      .eq("is_enabled", true),

    supabase
      .from("gpp_attendance_group_counts")
      .select(
        "attendance_date, meal, company_id, category_id, head_count"
      )
      .gte("attendance_date", dateToString(firstDay))
      .lte("attendance_date", dateToString(lastDay)),
  ]);

  if (
    companiesResult.error ||
    categoriesResult.error ||
    assignmentsResult.error ||
    countsResult.error
  ) {
    return (
      <div className="rounded-2xl border border-red-200 bg-red-50 p-5 text-red-800">
        Unable to load Monthly Meal Attendance.
      </div>
    );
  }

  const categoriesById = new Map(
    (categoriesResult.data ?? []).map((item) => [
      item.id,
      item.name,
    ])
  );

  const assignments = assignmentsResult.data ?? [];

  const companies: CompanyColumn[] = (
    companiesResult.data ?? []
  )
    .map((company) => ({
      id: company.id,
      name: company.name,
      groups: assignments
        .filter(
          (assignment) =>
            assignment.company_id === company.id
        )
        .flatMap((assignment) => {
          const categoryName = categoriesById.get(
            assignment.category_id
          );

          if (!categoryName) return [];

          return [
            {
              id: assignment.category_id,
              name: categoryName,
            },
          ];
        })
        .sort((a, b) =>
          a.name.localeCompare(b.name)
        ),
    }))
    .filter((company) => company.groups.length > 0);

  const countMap = new Map<
    string,
    number
  >();

  for (const row of countsResult.data ?? []) {
    const key = [
      row.attendance_date,
      row.meal,
      row.company_id,
      row.category_id,
    ].join("|");

    countMap.set(key, row.head_count);
  }

  const meals: {
    meal: "breakfast" | "lunch" | "dinner";
    label: string;
  }[] = [
    { meal: "breakfast", label: "Breakfast" },
    { meal: "lunch", label: "Lunch" },
    { meal: "dinner", label: "Dinner" },
  ];

  const rows: MealRow[] = [];

  let recordedCount = 0;
  let partialCount = 0;
  let missingCount = 0;

  for (
    let date = new Date(firstDay);
    date <= lastDay;
    date = new Date(
      date.getFullYear(),
      date.getMonth(),
      date.getDate() + 1
    )
  ) {
    const dateString = dateToString(date);

    for (const meal of meals) {
      const values: Record<
        string,
        Record<string, string>
      > = {};

      let foundCount = 0;
      let expectedCount = 0;

      for (const company of companies) {
        values[company.id] = {};

        for (const group of company.groups) {
          expectedCount++;

          const key = [
            dateString,
            meal.meal,
            company.id,
            group.id,
          ].join("|");

          const saved = countMap.get(key);

          if (saved !== undefined) {
            foundCount++;
            values[company.id][group.id] = String(saved);
          } else {
            values[company.id][group.id] = "0";
          }
        }
      }

      let status: MealRow["status"] = "missing";

      if (expectedCount > 0 && foundCount === expectedCount) {
        status = "recorded";
        recordedCount++;
      } else if (foundCount > 0) {
        status = "partial";
        partialCount++;
      } else {
        status = "missing";
        missingCount++;
      }

      rows.push({
        rowId: `${dateString}-${meal.meal}`,
        date: dateString,
        dateLabel: formatDateLabel(date),
        meal: meal.meal,
        mealLabel: meal.label,
        status,
        values,
      });
    }
  }

  const today = new Date();
  const todayId = `${dateToString(today)}-breakfast`;

  return (
    <MonthlyMealAttendance
      monthLabel={monthLabel}
      monthValue={monthValue}
      prevMonthValue={prevMonthValue}
      nextMonthValue={nextMonthValue}
      todayRowId={todayId}
      companies={companies}
      rows={rows}
      recordedCount={recordedCount}
      partialCount={partialCount}
      missingCount={missingCount}
    />
  );
}

export default function MonthlyMealAttendancePage({
  searchParams,
}: {
  searchParams?: Promise<{ month?: string }>;
}) {
  return (
    <Suspense fallback={monthlyLoading()}>
      <MonthlyPageContent searchParams={searchParams} />
    </Suspense>
  );
}