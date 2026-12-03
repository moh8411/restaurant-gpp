import { requireSuperAdmin } from "@/lib/auth/require-super-admin";
import { meals } from "../attendance-rules";
import { isAttendanceMonth, loadAttendanceMonth } from "../month-data";
import { createAttendanceWorkbook } from "./workbook";

const headers = { "Cache-Control": "private, no-store", "X-Content-Type-Options": "nosniff" };

export async function GET(request: Request) {
  await requireSuperAdmin();
  const month = new URL(request.url).searchParams.get("month");
  if (!month || !isAttendanceMonth(month)) {
    return new Response("Choose a valid attendance month.", { status: 400, headers });
  }

  try {
    const { dates, companies, countsFor } = await loadAttendanceMonth(month);
    const workbook = createAttendanceWorkbook(
      ["Date", "Meal", ...companies.flatMap(({ name }) => [name + " - Iraqi", name + " - Pakistani"])],
      dates.flatMap((date) => meals.map((meal) => [
        date, meal[0].toUpperCase() + meal.slice(1),
        ...companies.flatMap(({ id }) => {
          const { iraqi, pakistani } = countsFor(id, date, meal);
          return [iraqi, pakistani];
        }),
      ])),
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
