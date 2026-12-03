export const meals = ["breakfast", "lunch", "dinner"] as const;
export type Meal = typeof meals[number];

export function monthlyAttendanceHref(date: string, meal?: string) {
  const target = meals.find((item) => item === meal) ?? "breakfast";
  return `/dashboard/monthly-attendance?month=${date.slice(0, 7)}#${date}-${target}`;
}
