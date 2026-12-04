import { shiftCalendarDay, todayInBaghdad } from "@/lib/calendar-date";
import type { Meal } from "../monthly-attendance/attendance-rules";

export const mealSchedule = [
  { meal: "breakfast", label: "Next Day Breakfast", startsAt: 19 * 60 },
  { meal: "lunch", label: "Lunch", startsAt: 6 * 60 },
  { meal: "dinner", label: "Dinner", startsAt: 11 * 60 },
] as const satisfies readonly { meal: Meal; label: string; startsAt: number }[];

const minutesPerDay = 24 * 60;
const minuteMs = 60_000;
const baghdadClock = new Intl.DateTimeFormat("en-GB", {
  timeZone: "Asia/Baghdad", hour: "numeric", minute: "numeric", hourCycle: "h23",
});
const baghdadDateTime = new Intl.DateTimeFormat("en-US", {
  timeZone: "Asia/Baghdad", month: "short", day: "numeric", hour: "numeric", minute: "2-digit", hour12: true,
});
const scheduleClock = new Intl.DateTimeFormat("en-US", {
  timeZone: "UTC", hour: "numeric", minute: "2-digit", hour12: true,
});

export function displayScheduleWindow(index: number) {
  const start = mealSchedule[index].startsAt;
  const end = mealSchedule[(index + 1) % mealSchedule.length].startsAt;
  return scheduleClock.format(start * minuteMs) + " – " + scheduleClock.format(end * minuteMs);
}

export function formatBaghdadDateTime(time: string) {
  return baghdadDateTime.format(new Date(time));
}

export function currentMealWindow(now: Date) {
  const today = todayInBaghdad(now);
  const [hour, minute] = baghdadClock.format(now).split(":").map(Number);
  const minuteOfDay = hour * 60 + minute;
  const [breakfast, lunch, dinner] = mealSchedule;
  const index = minuteOfDay >= breakfast.startsAt || minuteOfDay < lunch.startsAt ? 0 : minuteOfDay < dinner.startsAt ? 1 : 2;
  const current = mealSchedule[index];
  const next = mealSchedule[(index + 1) % mealSchedule.length];
  const nextDayBreakfast = current.meal === "breakfast" && minuteOfDay >= breakfast.startsAt;
  const date = nextDayBreakfast ? shiftCalendarDay(today, 1) : today;
  const title = current.meal === "breakfast"
    ? (nextDayBreakfast ? "Tomorrow’s Breakfast" : "This Morning’s Breakfast")
    : "Today’s " + current.label;
  const minutesToNext = (next.startsAt - minuteOfDay + minutesPerDay) % minutesPerDay;
  const nextStartsAt = Math.floor(now.getTime() / minuteMs) * minuteMs + minutesToNext * minuteMs;

  return { meal: current.meal, date, title, window: displayScheduleWindow(index), next, nextStartsAt };
}
