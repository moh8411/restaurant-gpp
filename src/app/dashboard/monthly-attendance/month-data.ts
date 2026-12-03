import "server-only";

import { createClient } from "@/lib/supabase/server";

export function isAttendanceMonth(month: string) {
  return /^(?:20\d{2}|2100)-(?:0[1-9]|1[0-2])$/.test(month);
}

function monthDates(month: string) {
  const [year, number] = month.split("-").map(Number);
  const length = new Date(Date.UTC(year, number, 0)).getUTCDate();
  return Array.from({ length }, (_, index) => month + "-" + String(index + 1).padStart(2, "0"));
}

type Counts = { iraqi: number | null; pakistani: number | null };

export async function loadAttendanceMonth(month: string) {
  const dates = monthDates(month);
  const supabase = await createClient();
  const companies: { id: string; name: string }[] = [];
  const records = new Map<string, Counts>();
  const pageSize = 1000;
  for (let offset = 0; ; offset += pageSize) {
    const { data, error } = await supabase.from("companies").select("id,name")
      .eq("is_active", true).order("name").order("id").range(offset, offset + pageSize - 1);
    if (error) throw new Error("Unable to load companies.", { cause: error });
    companies.push(...data);
    if (data.length < pageSize) break;
  }

  for (let offset = 0; companies.length > 0; offset += pageSize) {
    const { data, error } = await supabase.from("meal_attendance")
      .select("attendance_date,company_id,meal,nationality,person_count")
      .gte("attendance_date", dates[0]).lte("attendance_date", dates[dates.length - 1])
      .order("id").range(offset, offset + pageSize - 1);
    if (error) throw new Error("Unable to load attendance.", { cause: error });
    for (const row of data) {
      if (row.nationality !== "iraqi" && row.nationality !== "pakistani") continue;
      const key = `${row.company_id}|${row.attendance_date}|${row.meal}`;
      const counts = records.get(key) ?? { iraqi: null, pakistani: null };
      if (row.nationality === "iraqi") counts.iraqi = row.person_count;
      else counts.pakistani = row.person_count;
      records.set(key, counts);
    }
    if (data.length < pageSize) break;
  }

  return {
    dates, companies,
    countsFor(company: string, date: string, meal: string): Counts {
      return records.get(`${company}|${date}|${meal}`) ?? { iraqi: null, pakistani: null };
    },
  };
}
