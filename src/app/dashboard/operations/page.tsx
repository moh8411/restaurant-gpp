import { displayUnit } from "@/lib/format-numbers";
import { isCalendarDate, todayInBaghdad } from "@/lib/calendar-date";
import { PageHeading } from "@/components/page-heading";
import { Suspense } from "react";
import Link from "next/link";
import { connection } from "next/server";

import { AlertTriangle, ArrowRight, CheckCircle2 } from "lucide-react";

import { attendanceChecks, loadAttendanceGroups } from "../monthly-attendance/month-data";
import { mealLabels, monthlyAttendanceHref } from "../monthly-attendance/attendance-rules";
import styles from "../purchases/transactions.module.css";

import { createClient } from "@/lib/supabase/server";
import { requireSuperAdmin } from "@/lib/auth/require-super-admin";

type PageProps = {
  searchParams: Promise<{
    date?: string | string[];
  }>;
};

type InventoryIssue = {
  food_item_id: string;
  name_ar: string;
  unit: string;
  ledger_balance: string;
  effective_balance: string;
  is_negative: boolean;
};

type DailyChecks = {
  date: string;

  inventory_issues: InventoryIssue[];
  inventory_issue_count: number;
  negative_stock_count: number;

  purchase_count: number;
  consumption_count: number;
};

function isDailyChecks(
  value: unknown
): value is DailyChecks {
  if (
    !value ||
    typeof value !== "object" ||
    Array.isArray(value)
  ) {
    return false;
  }

  const row = value as Record<string, unknown>;

  return (
    Array.isArray(row.inventory_issues) &&
    typeof row.inventory_issue_count === "number" &&
    typeof row.negative_stock_count === "number" &&
    typeof row.purchase_count === "number" &&
    typeof row.consumption_count === "number"
  );
}

function AttendanceStatus({ row }: { row: ReturnType<typeof attendanceChecks>[number] }) {
  if (row.complete) return <span className={styles.state}>Complete</span>;
  if (row.recorded) return <span className={styles.state} data-tone="warn">Partial · {row.recorded}/{row.groups.length}</span>;
  return <span className={styles.state} data-tone="error">Missing</span>;
}

async function OperationsContent({
  searchParams,
}: PageProps) {
  await connection();
  await requireSuperAdmin();

  const params = await searchParams;
  const today = todayInBaghdad();

  const selectedDate =
    typeof params.date === "string"
      ? params.date
      : today;

  if (
    !isCalendarDate(selectedDate) ||
    selectedDate > today
  ) {
    return (
      <div className={styles.stack}>
        <PageHeading
          title="Invalid Date"
          description="Select a valid date up to and including today."
          actions={<Link href="/dashboard/operations" className="work-button">Return to Today</Link>}
        />
      </div>
    );
  }

  const supabase = await createClient();

  const [{ data: activity, error }, register] = await Promise.all([
    supabase.rpc("get_gpp_daily_checks", { p_day: selectedDate }),
    loadAttendanceGroups(supabase, selectedDate, selectedDate).catch((error: unknown) => {
      console.error("Daily attendance load failed:", error);
      return null;
    }),
  ]);

  const data = !error && isDailyChecks(activity) ? activity : null;
  if (!data) console.error("Daily Operations Check:", error?.message);

  const checks = register ? attendanceChecks(register, selectedDate) : null;
  const incomplete = checks?.filter((row) => !row.complete) ?? [];
  const expected = checks?.length ?? 0;
  const complete = expected - incomplete.length;

  return (
    <div className={styles.stack}>
      <PageHeading
        title="Daily Operations Check"
        description="Review meal attendance, current stock and saved transactions."
      />

      <form
        action="/dashboard/operations"
        method="get"
        className={`work-panel ${styles.panelBody} ${styles.dateForm}`}
      >
        <label className={styles.field}>
          Operations Date
          <input
            className={styles.input}
            type="date"
            name="date"
            key={selectedDate}
            defaultValue={selectedDate}
            max={today}
            required
          />
        </label>
        <button type="submit" className="work-button work-primary">Run Checks</button>
      </form>

      <dl className={`work-panel ${styles.checksSummary}`} aria-label="Operations totals">
        <div>
          <dt>Attendance Complete</dt>
          <dd>
            <strong>{checks ? `${complete}/${expected}` : "—"}</strong>
            <span className={styles.meta}>Company and meal combinations</span>
          </dd>
        </div>
        <div data-tone={incomplete.length > 0 ? "warn" : undefined}>
          <dt>Missing / Partial</dt>
          <dd>
            <strong>{checks ? incomplete.length : "—"}</strong>
            <span className={styles.meta}>Attendance entries to review</span>
          </dd>
        </div>
        <div data-tone={data && data.inventory_issue_count > 0 ? "error" : undefined}>
          <dt>Inventory Issues</dt>
          <dd>
            <strong>{data?.inventory_issue_count ?? "—"}</strong>
            <span className={styles.meta}>Current ledger discrepancies or negative stock</span>
          </dd>
        </div>
        <div>
          <dt>Valid Transactions</dt>
          <dd>
            <strong>{data ? data.purchase_count + data.consumption_count : "—"}</strong>
            {data && <span className={styles.meta}>{data.purchase_count} purchases · {data.consumption_count} consumption records</span>}
          </dd>
        </div>
      </dl>

      <div className={styles.checksLayout}>
        <section className="work-panel" aria-labelledby="attendance-check-heading">
          <header className={styles.panelHeading}>
            <div>
              <h2 id="attendance-check-heading">Attendance Completeness</h2>
              <p>Each meal needs a count for every group enabled for that company.</p>
            </div>
            <Link href={monthlyAttendanceHref(selectedDate)} className="work-button">
              Open Attendance <ArrowRight size={15} aria-hidden="true" />
            </Link>
          </header>
          <div className={styles.panelBody}>
            {!checks ? (
              <p className={styles.notice} data-tone="error" role="alert">Unable to load attendance. Run checks again.</p>
            ) : expected === 0 ? (
              <p className={styles.notice}>
                <AlertTriangle size={17} aria-hidden="true" />
                No enabled groups found. Check the attendance groups for active companies.
              </p>
            ) : incomplete.length === 0 ? (
              <p className={styles.notice} data-tone="success">
                <CheckCircle2 size={17} aria-hidden="true" />
                All active companies have complete attendance.
              </p>
            ) : (
              <p className={styles.notice}>
                <AlertTriangle size={17} aria-hidden="true" />
                {incomplete.length === 1
                  ? "1 meal entry needs a group count."
                  : `${incomplete.length} meal entries have missing group counts.`}
              </p>
            )}
          </div>

          {expected > 0 && (
            <div tabIndex={0} role="region" aria-label="Company attendance check" className="table-scroll">
              <table role="table" className={`${styles.ledger} ${styles.checkLedger}`}>
                <thead role="rowgroup">
                  <tr role="row">
                    <th role="columnheader" scope="col">Company</th>
                    <th role="columnheader" scope="col">Meal</th>
                    <th role="columnheader" scope="col">Group counts</th>
                    <th role="columnheader" scope="col">Status</th>
                    <th role="columnheader" scope="col">Action</th>
                  </tr>
                </thead>
                <tbody role="rowgroup">
                  {checks?.map((row) => (
                    <tr role="row" key={`${row.companyId}-${row.meal}`}>
                      <th role="rowheader" scope="row"><bdi>{row.companyName}</bdi></th>
                      <td role="cell">{mealLabels[row.meal]}</td>
                      <td role="cell">
                        <dl className={styles.groupCounts}>
                          {row.groups.map((group) => (
                            <div key={group.id} data-missing={group.count === null}>
                              <dt><bdi>{group.name}</bdi></dt>
                              <dd>{group.count ?? <span aria-label="Missing">—</span>}</dd>
                            </div>
                          ))}
                        </dl>
                      </td>
                      <td role="cell"><AttendanceStatus row={row} /></td>
                      <td role="cell">
                        <Link
                          href={monthlyAttendanceHref(selectedDate, row.meal)}
                          className={styles.tableLink}
                          aria-label={`${row.complete ? "Review" : "Enter"} ${mealLabels[row.meal]} for ${row.companyName}`}
                        >
                          {row.complete ? "Review" : "Enter"}
                        </Link>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>

        {!data ? (
          <p className={styles.notice} data-tone="error" role="alert">
            Inventory and transaction checks are unavailable. Run checks again.
          </p>
        ) : (
          <div className={styles.stack}>
            <section className="work-panel" aria-labelledby="stock-check-heading">
              <header className={styles.panelHeading}>
                <div>
                  <h2 id="stock-check-heading">Inventory Reconciliation</h2>
                  <p>Current balances use the full transaction history, regardless of the selected date.</p>
                </div>
                <Link href="/dashboard/inventory" className="work-button">
                  Open Inventory <ArrowRight size={15} aria-hidden="true" />
                </Link>
              </header>
              <div className={styles.panelBody}>
                {data.inventory_issue_count === 0 ? (
                  <p className={styles.notice} data-tone="success">
                    <CheckCircle2 size={17} aria-hidden="true" />
                    The ledger matches active stock. All balances are zero or above.
                  </p>
                ) : (
                  <div className={styles.notice} data-tone="error">
                    <AlertTriangle size={17} aria-hidden="true" />
                    <div className={styles.checkNotice}>
                      <p><strong>{data.inventory_issue_count} {data.inventory_issue_count === 1 ? "inventory issue needs" : "inventory issues need"} investigation.</strong></p>
                      <p>Negative stock items · {data.negative_stock_count}</p>
                      <p>Check the transaction history before making stock adjustments.</p>
                    </div>
                  </div>
                )}
              </div>
              {data.inventory_issue_count > 0 && (
                <ul className={styles.stockRows}>
                  {data.inventory_issues.map((item) => (
                    <li key={item.food_item_id} className={styles.panelBody}>
                      <h3><bdi>{item.name_ar}</bdi></h3>
                      <dl className={styles.stockDetails}>
                        <div><dt>Full Ledger</dt><dd>{item.ledger_balance} {displayUnit(item.unit)}</dd></div>
                        <div><dt>Effective Stock</dt><dd>{item.effective_balance} {displayUnit(item.unit)}</dd></div>
                      </dl>
                      {item.is_negative && <p className={styles.fieldError}>Negative inventory detected.</p>}
                    </li>
                  ))}
                </ul>
              )}
            </section>

            <section className="work-panel" aria-labelledby="saved-activity-heading">
              <header className={styles.panelHeading}>
                <div>
                  <h2 id="saved-activity-heading">Saved Transaction Activity</h2>
                  <p>Active transactions on <time dateTime={selectedDate}>{selectedDate}</time></p>
                </div>
              </header>
              <Link href="/dashboard/purchases" className={`${styles.panelBody} ${styles.activityRow}`}>
                <span>Purchase Bills</span>
                <strong>{data.purchase_count}</strong>
                <ArrowRight size={16} aria-hidden="true" />
              </Link>
              <Link href="/dashboard/consumption" className={`${styles.panelBody} ${styles.activityRow}`}>
                <span>Food Consumption Records</span>
                <strong>{data.consumption_count}</strong>
                <ArrowRight size={16} aria-hidden="true" />
              </Link>
            </section>
          </div>
        )}
      </div>
    </div>
  );
}

function Loading() {
  return (
    <div className={styles.stack}>
      <PageHeading title="Daily Operations Check" />
      <p role="status" className={`work-panel ${styles.empty}`}>Loading operational checks…</p>
    </div>
  );
}

export default function OperationsPage({ searchParams }: PageProps) {
  return (
    <Suspense fallback={<Loading />}>
      <OperationsContent searchParams={searchParams} />
    </Suspense>
  );
}
