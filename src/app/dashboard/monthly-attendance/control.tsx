"use client";

import { useActionState, useState } from "react";
import { LockKeyhole, LockKeyholeOpen, History } from "lucide-react";
import { changeMonth } from "./actions";
import { ActionFeedback } from "@/components/action-feedback";

export type EventRow = {
  id: number;
  service_date: string;
  staff: string | null;
  actor: string | null;
  changed_at: string;
  entity: string;
  operation: string;
  before_data: Record<string, unknown> | null;
  after_data: Record<string, unknown> | null;
};
export type Control = { locked: boolean; reason: string; history: EventRow[] };
const names: Record<string, string> = {
  month: "Month",
  purchase_bills: "Purchase",
  consumption_records: "Consumption",
  gpp_attendance_group_counts: "Attendance",
  purchase_items: "Purchase item",
  consumption_items: "Ingredient",
};
const time = new Intl.DateTimeFormat("en-GB", {
  timeZone: "Asia/Baghdad",
  dateStyle: "medium",
  timeStyle: "short",
});

export function MonthControl({
  control,
  month,
  drafts,
}: {
  control: Control | null;
  month: string;
  drafts: number;
}) {
  const [state, action, pending] = useActionState(changeMonth, { success: false, message: "" });
  const [limit, show] = useState(5);
  if (!control)
    return (
      <p className="control-off">
        Month locking and change history unavailable. Check the V4 database setup.
      </p>
    );
  const { locked, reason, history } = control;
  const Icon = locked ? LockKeyhole : LockKeyholeOpen;
  return (
    <details className="work-panel month-control" data-locked={locked}>
      <summary>
        <Icon size={17} />
        {locked ? "Month closed" : "Month open"}{" "}
        <span>
          <History size={16} /> Change history
        </span>
      </summary>
      <div>
        <p>
          Closing {month} blocks changes to attendance, purchases and consumption for that month. Only a Super
          Admin can reopen it.
        </p>
        {reason && (
          <p>
            Last reason · <bdi>{reason}</bdi>
          </p>
        )}
        <form action={action} key={String(locked)} className="insight-tools">
          <input type="hidden" name="month" value={month} />
          <input type="hidden" name="locked" value={String(!locked)} />
          <label>
            Reason{" "}
            <input
              type="text"
              name="reason"
              required
              maxLength={300}
              placeholder={locked ? "Why reopen?" : "Why close?"}
            />
          </label>
          <label>
            <input type="checkbox" required /> Confirm {month}
          </label>
          <button className="work-button" type="submit" disabled={pending || (!locked && drafts > 0)}>
            {locked ? "Reopen month" : "Close month"}
          </button>
        </form>
        {!locked && drafts > 0 && <p>Save or clear this month’s drafts before closing.</p>}
        <ActionFeedback success={state.success} message={state.message} />
        <h3>Latest changes · Baghdad time</h3>
        {!history.length && <p>No recorded changes for this month.</p>}
        {history.slice(0, limit).map((row) => {
          const data = row.after_data ?? row.before_data ?? {};
          const keys = Array.from(
            new Set([...Object.keys(row.before_data ?? {}), ...Object.keys(row.after_data ?? {})]),
          ).filter((k) => row.before_data?.[k] !== row.after_data?.[k]);
          return (
            <details key={row.id} className="audit-event">
              <summary>
                <strong>
                  {names[row.entity] ?? row.entity} · {row.operation}
                </strong>
                <span>
                  {row.service_date} {String(data.meal ?? "")}{" "}
                  {data.head_count !== undefined &&
                    " · " + (row.before_data?.head_count ?? "—") + " → " + data.head_count}
                </span>
                <span>
                  {row.staff ?? row.actor ?? "System"} · {time.format(new Date(row.changed_at))}
                </span>
              </summary>
              <div className="insight-scroll">
                <table className="insight-table">
                  <thead>
                    <tr>
                      <th>Field</th>
                      <th>Before</th>
                      <th>After</th>
                    </tr>
                  </thead>
                  <tbody>
                    {keys.map((k) => (
                      <tr key={k}>
                        <th scope="row">{k.replaceAll("_", " ")}</th>
                        <td>{String(row.before_data?.[k] ?? "—")}</td>
                        <td>{String(row.after_data?.[k] ?? "—")}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
                {row.operation === "UPDATE" && (
                  <p>
                    Record · {String(data.id ?? data.company_id ?? "")} {String(data.category_id ?? "")}
                  </p>
                )}
              </div>
            </details>
          );
        })}
        {limit < history.length && (
          <button className="work-button" type="button" onClick={() => show(limit + 10)}>
            Show more
          </button>
        )}
        {history.length === 100 && <p>Showing the latest 100 events for this month.</p>}
      </div>
    </details>
  );
}
