import { requireSuperAdmin } from "@/lib/auth/require-super-admin";
import { createClient } from "@/lib/supabase/server";
import { mealLabels } from "../attendance-rules";
import { attendanceMonthView, isAttendanceMonth, loadAttendanceMonth } from "../month-data";
import { createAttendanceWorkbook } from "./workbook";

const headers = { "Cache-Control": "private, no-store", "X-Content-Type-Options": "nosniff" };

export async function GET(request: Request) {
  await requireSuperAdmin();
  const query = new URL(request.url).searchParams;
  const month = query.get("month");
  if (!month || !isAttendanceMonth(month)) {
    return new Response("Choose a valid attendance month.", { status: 400, headers });
  }

  try {
    const supabase = await createClient();
    const { columns, rows } = attendanceMonthView(await loadAttendanceMonth(supabase, month), {
      company: query.get("company"), meal: query.get("meal"), status: query.get("status"),
    });
    const workbook = createAttendanceWorkbook(
      ["Date", "Meal", ...columns.map(({ companyName, groupName }) => `${companyName} - ${groupName}`)],
      rows.map(({ date, meal, values }) => [date, mealLabels[meal], ...values.map((value) => value ?? "—")]),
    );

    return new Response(new Uint8Array(workbook), {
      headers: {
        ...headers,
        "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        "Content-Disposition": `attachment; filename="attendance-${month}.xlsx"`,
      },
    });
  } catch (error) {
    console.error("Monthly attendance export failed:", error);
    return new Response("Unable to export attendance. Please try again.", { status: 500, headers });
  }
}
