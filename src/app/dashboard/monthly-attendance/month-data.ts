import "server-only";
import { shiftCalendarDay } from "@/lib/calendar-date";

import type { createClient } from "@/lib/supabase/server";
import { attendanceStatuses, meals, type Meal } from "./attendance-rules";

const pageSize = 500;

export async function readRows<Row>(loadPage: (from: number, to: number) => PromiseLike<{
  data: Row[] | null;
  error: unknown;
}>) {
  const rows: Row[] = [];
  for (let offset = 0; ; offset += pageSize) {
    const { data, error } = await loadPage(offset, offset + pageSize - 1);
    if (error) throw error;
    if (!data) return rows;
    rows.push(...data);
    if (data.length < pageSize) return rows;
  }
}

export function isAttendanceMonth(month: string) {
  return /^(?:20\d{2}|2100)-(?:0[1-9]|1[0-2])$/.test(month);
}

type Client = Awaited<ReturnType<typeof createClient>>;

export type AttendanceSource = {
  companies: { id: string; name: string; is_active: boolean }[];
  categories: { id: string; name: string }[];
  records: {
    attendance_date: string; meal: string; company_id: string;
    category_id: string; head_count: number | null;
  }[];
};

export async function loadAttendanceSource(
  supabase: Client,
  firstDate: string,
  lastDate: string,
): Promise<AttendanceSource> {
  const [companies, categories, records] = await Promise.all([
    readRows((from, to) => supabase.from("companies").select("id,name,is_active")
      .order("name").order("id").range(from, to)),
    readRows((from, to) => supabase.from("gpp_attendance_categories").select("id,name")
      .order("id").range(from, to)),
    readRows((from, to) => supabase.from("gpp_attendance_group_counts")
      .select("attendance_date,meal,company_id,category_id,head_count")
      .gte("attendance_date", firstDate).lte("attendance_date", lastDate)
      .order("attendance_date").order("meal").order("company_id").order("category_id").range(from, to)),
  ]);
  return { companies, categories, records };
}

export async function loadAttendanceGroups(supabase: Client, firstDate: string, lastDate: string) {
  const [source, assignments] = await Promise.all([
    loadAttendanceSource(supabase, firstDate, lastDate),
    readRows((from, to) => supabase.from("gpp_company_attendance_categories").select("company_id,category_id")
      .eq("is_enabled", true).order("company_id").order("category_id").range(from, to)),
  ]);
  const { categories, records } = source;
  const activeCompanies = source.companies.filter(company => company.is_active);

  const categoriesById = new Map<string, string>(categories.map(({ id, name }) => [id, name]));
  const groupsByCompany = new Map<string, { id: string; name: string }[]>();
  for (const { company_id, category_id } of assignments) {
    const name = categoriesById.get(category_id);
    if (!name) continue;
    const groups = groupsByCompany.get(company_id) ?? [];
    groups.push({ id: category_id, name });
    groupsByCompany.set(company_id, groups);
  }

  const companies = activeCompanies.flatMap(({ id, name }: { id: string; name: string }) => {
    const groups = groupsByCompany.get(id);
    return groups?.length ? [{ id, name, groups: groups.sort((a, b) => a.name.localeCompare(b.name)) }] : [];
  });

  const counts = new Map<string, number>();
  for (const { attendance_date, meal, company_id, category_id, head_count } of records) {
    if (head_count !== null) counts.set([attendance_date, meal, company_id, category_id].join("|"), Number(head_count));
  }

  return {
    source,
    companies,
    countFor(date: string, meal: string, company: string, group: string) {
      return counts.get([date, meal, company, group].join("|")) ?? null;
    },
  };
}

// A count of zero is a recorded answer. An unassigned category is never required.
export function attendanceChecks(attendance: Awaited<ReturnType<typeof loadAttendanceGroups>>, date: string) {
  return attendance.companies.flatMap((company) => meals.map((meal) => {
    const groups = company.groups.map((group) => ({
      ...group,
      count: attendance.countFor(date, meal, company.id, group.id),
    }));
    const recorded = groups.filter(({ count }) => count !== null).length;
    return {
      companyId: company.id, companyName: company.name, meal, groups, recorded,
      complete: recorded === groups.length,
    };
  }));
}

export function mealAttention(checks: ReturnType<typeof attendanceChecks>) {
  const expectedGroups = checks.filter(({ meal }) => meal === meals[0])
    .reduce((total, row) => total + row.groups.length, 0);
  const unfinished = meals.map((meal) => ({
    meal,
    recordedGroups: checks.filter((row) => row.meal === meal)
      .reduce((total, row) => total + row.recorded, 0),
  })).filter(({ recordedGroups }) => recordedGroups < expectedGroups);
  return { expectedGroups, unfinished };
}

export async function loadAttendanceMonth(supabase: Client, month: string) {
  const [year, number] = month.split("-").map(Number);
  const length = new Date(Date.UTC(year, number, 0)).getUTCDate();
  const dates = Array.from({ length }, (_, index) => month + "-" + String(index + 1).padStart(2, "0"));
  const attendance = await loadAttendanceGroups(supabase, shiftCalendarDay(dates[0], -1), dates[dates.length - 1]);
  return { ...attendance, dates };
}

type AttendanceRow = {
  id: string;
  date: string;
  meal: Meal;
  status: typeof attendanceStatuses[number];
  values: (number | null)[];
};

export function attendanceMonthView(
  attendance: Awaited<ReturnType<typeof loadAttendanceMonth>>,
  query: { company?: unknown; meal?: unknown; status?: unknown },
) {
  const company = attendance.companies.find(({ id }) => id === query.company)?.id;
  const meal = meals.find((value) => value === query.meal);
  const status = attendanceStatuses.find((value) => value === query.status);
  const filters = { company, meal, status };
  const companies = company ? attendance.companies.filter(({ id }) => id === company) : attendance.companies;
  const columns = companies.flatMap(({ id, name, groups }) => groups.map((group) => ({
    companyId: id, companyName: name, groupId: group.id, groupName: group.name,
  })));

  const totals = { recorded: 0, partial: 0, missing: 0 };
  const rows = columns.length === 0 ? [] : attendance.dates.flatMap((date) => (meal ? [meal] : meals).flatMap<AttendanceRow>((meal) => {
    const values = columns.map(({ companyId, groupId }) => attendance.countFor(date, meal, companyId, groupId));
    const recorded = values.filter((value) => value !== null).length;
    const rowStatus = recorded === values.length ? "recorded" : recorded > 0 ? "partial" : "missing";
    totals[rowStatus]++;
    return !status || rowStatus === status ? [{ id: date + "-" + meal, date, meal, status: rowStatus, values }] : [];
  }));

  return { companyOptions: attendance.companies.map(({ id, name }) => ({ id, name })), filters, companies, columns, rows, totals };
}

export type AttendanceMonthView = ReturnType<typeof attendanceMonthView>;
