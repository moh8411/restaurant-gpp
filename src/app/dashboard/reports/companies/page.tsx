import { Suspense } from "react";
import { connection } from "next/server";
import { requireSuperAdmin } from "@/lib/auth/require-super-admin";
import { createClient } from "@/lib/supabase/server";
import { todayInBaghdad } from "@/lib/calendar-date";
import { isAttendanceMonth } from "../../monthly-attendance/month-data";
import { loadCompanies } from "../../insights/load";
import { CompaniesReport } from "./report";

export const instant = false;
type Props = { searchParams: Promise<{ month?: string; company?: string }> };
async function Content({ searchParams }: Props) {
  await connection();
  await requireSuperAdmin();
  const params = await searchParams;
  const today = todayInBaghdad();
  const current = today.slice(0, 7);
  const month =
    typeof params.month === "string" && isAttendanceMonth(params.month) && params.month <= current
      ? params.month
      : current;
  const client = await createClient();
  const result = await loadCompanies(client, month, today).catch(() => null);
  if (!result)
    return (
      <p className="work-panel p-4" role="alert">
        Could not read monthly attendance. Please refresh.
      </p>
    );
  return <CompaniesReport data={result} today={today} company={params.company} />;
}
export default function Page(props: Props) {
  return (
    <Suspense fallback={<p role="status">Preparing company reports…</p>}>
      <Content {...props} />
    </Suspense>
  );
}
