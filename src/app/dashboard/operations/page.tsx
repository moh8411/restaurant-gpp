import { displayUnit } from "@/lib/format-numbers";
import { isCalendarDate, todayInBaghdad } from "@/lib/calendar-date";
import { PageHeading } from "@/components/page-heading";
import { Suspense } from "react";
import Link from "next/link";
import { connection } from "next/server";

import { AlertTriangle, ArrowRight, CheckCircle2 } from "lucide-react";

import { monthlyAttendanceHref } from "../monthly-attendance/attendance-rules";
import styles from "../purchases/transactions.module.css";

import { createClient } from "@/lib/supabase/server";
import { requireSuperAdmin } from "@/lib/auth/require-super-admin";

type PageProps = {
  searchParams: Promise<{
    date?: string | string[];
  }>;
};

type AttendanceCheck = {
  company_id: string;
  company_name: string;
  meal: string;
  saved_rows: number;
  iraqi: number;
  pakistani: number;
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

  attendance_rows: AttendanceCheck[];
  attendance_expected_groups: number;
  attendance_complete_groups: number;

  inventory_issues: InventoryIssue[];
  inventory_issue_count: number;
  negative_stock_count: number;

  purchase_count: number;
  consumption_count: number;
};

function mealLabel(meal: string) {
  switch (meal) {
    case "breakfast":
      return "Breakfast";
    case "lunch":
      return "Lunch";
    case "dinner":
      return "Dinner";
    default:
      return meal;
  }
}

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
    Array.isArray(row.attendance_rows) &&
    Array.isArray(row.inventory_issues) &&
    typeof row.attendance_expected_groups === "number" &&
    typeof row.attendance_complete_groups === "number" &&
    typeof row.inventory_issue_count === "number" &&
    typeof row.negative_stock_count === "number" &&
    typeof row.purchase_count === "number" &&
    typeof row.consumption_count === "number"
  );
}

function AttendanceStatus({ savedRows }: { savedRows: number }) {
  if (savedRows === 2) return <span className={styles.state}>Complete</span>;
  if (savedRows === 1) return <span className={styles.state} data-tone="warn">Partial</span>;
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

  const { data, error } = await supabase.rpc(
    "get_gpp_daily_checks",
    {
      p_day: selectedDate,
    }
  );

  if (error || !isDailyChecks(data)) {
    console.error(
      "Daily Operations Check:",
      error?.message
    );

    return (
      <div className={styles.stack}>
        <PageHeading title="Daily Operations Check" />
        <p className={styles.notice} data-tone="error" role="alert">Unable to load operational checks.</p>
      </div>
    );
  }

  const incomplete = data.attendance_rows.filter(
    (row) => row.saved_rows !== 2
  );

  const expected = data.attendance_expected_groups;
  const complete = data.attendance_complete_groups;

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
            <strong>{complete}/{expected}</strong>
            <span className={styles.meta}>Company and meal combinations</span>
          </dd>
        </div>
        <div data-tone={incomplete.length > 0 ? "warn" : undefined}>
          <dt>Missing / Partial</dt>
          <dd>
            <strong>{incomplete.length}</strong>
            <span className={styles.meta}>Attendance entries to review</span>
          </dd>
        </div>
        <div data-tone={data.inventory_issue_count > 0 ? "error" : undefined}>
          <dt>Inventory Issues</dt>
          <dd>
            <strong>{data.inventory_issue_count}</strong>
            <span className={styles.meta}>Current ledger discrepancies or negative stock</span>
          </dd>
        </div>
        <div>
          <dt>Valid Transactions</dt>
          <dd>
            <strong>{data.purchase_count + data.consumption_count}</strong>
            <span className={styles.meta}>{data.purchase_count} purchases · {data.consumption_count} consumption records</span>
          </dd>
        </div>
      </dl>

      <div className={styles.checksLayout}>
        <section className="work-panel" aria-labelledby="attendance-check-heading">
          <header className={styles.panelHeading}>
            <div>
              <h2 id="attendance-check-heading">Attendance Completeness</h2>
              <p>Each active company needs Iraqi and Pakistani counts for every meal.</p>
            </div>
            <Link href={monthlyAttendanceHref(selectedDate)} className="work-button">
              Open Attendance <ArrowRight size={15} aria-hidden="true" />
            </Link>
          </header>
          <div className={styles.panelBody}>
            {expected === 0 ? (
              <p className={styles.notice}>
                <AlertTriangle size={17} aria-hidden="true" />
                No active companies found. Add or activate companies before checking attendance.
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
                  ? "1 company and meal combination is missing one or both counts."
                  : `${incomplete.length} company and meal combinations are missing one or both counts.`}
              </p>
            )}
          </div>

          {expected > 0 && (
            <div tabIndex={0} role="region" aria-label="Company attendance check" className="table-scroll">
              <table className={styles.ledger}>
                <thead>
                  <tr>
                    <th scope="col">Company</th>
                    <th scope="col">Meal</th>
                    <th scope="col" className={styles.numeric}>Iraqi</th>
                    <th scope="col" className={styles.numeric}>Pakistani</th>
                    <th scope="col">Status</th>
                    <th scope="col">Action</th>
                  </tr>
                </thead>
                <tbody>
                  {data.attendance_rows.map((row) => (
                    <tr key={`${row.company_id}-${row.meal}`}>
                      <th scope="row"><bdi>{row.company_name}</bdi></th>
                      <td>{mealLabel(row.meal)}</td>
                      <td className={styles.numeric}>{row.saved_rows === 0 ? "—" : row.iraqi}</td>
                      <td className={styles.numeric}>{row.saved_rows === 0 ? "—" : row.pakistani}</td>
                      <td><AttendanceStatus savedRows={row.saved_rows} /></td>
                      <td>
                        <Link
                          href={monthlyAttendanceHref(selectedDate, row.meal)}
                          className={styles.tableLink}
                        >
                          {row.saved_rows === 2 ? "Review" : "Enter"}
                        </Link>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>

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
