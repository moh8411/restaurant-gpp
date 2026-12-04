export const meals = ["breakfast", "lunch", "dinner"] as const;
export type Meal = typeof meals[number];
export const mealLabels: Record<Meal, string> = { breakfast: "Breakfast", lunch: "Lunch", dinner: "Dinner" };

export const attendanceStatuses = ["recorded", "partial", "missing"] as const;
export const statusLabels = { recorded: "Recorded", partial: "Partial", missing: "Missing" } as const;

export const monthlyAttendancePath = "/dashboard/monthly-attendance";

export type AttendanceFilters = {
  company?: string;
  meal?: Meal;
  status?: typeof attendanceStatuses[number];
};

export function attendanceQuery(month: string, filters: AttendanceFilters = {}) {
  const params = new URLSearchParams({ month });
  if (filters.company) params.set("company", filters.company);
  if (filters.meal) params.set("meal", filters.meal);
  if (filters.status) params.set("status", filters.status);
  return params.toString();
}

export function monthlyAttendanceHref(date: string, meal?: string) {
  const target = meals.find((item) => item === meal) ?? "breakfast";
  return `${monthlyAttendancePath}?${attendanceQuery(date.slice(0, 7))}#${date}-${target}`;
}
