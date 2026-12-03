"use client";

import { AlertTriangle } from "lucide-react";
import { useRouter } from "next/navigation";
import { useActionState, useEffect, useRef, useState } from "react";

import { ActionFeedback } from "@/components/action-feedback";
import { PageHeading } from "@/components/page-heading";

import styles from "../purchases/transactions.module.css";
import { voidConsumptionRecord, voidPurchaseBill, type CorrectionActionState } from "./actions";

const initialCorrectionState: CorrectionActionState = {
  success: false,
  message: "",
  recordId: null,
};
export type CorrectionPurchase = {
  id: string;
  bill_date: string;
  supplier_name: string;
  currency: string;
  voided_at: string | null;
  void_reason: string | null;
  created_at: string;
};

export type CorrectionConsumption = {
  id: string;
  consumption_date: string;
  meal: string;
  voided_at: string | null;
  void_reason: string | null;
  created_at: string;
};

export type AuditEntry = {
  id: string;
  action: string;
  table_name: string;
  actor_username: string;
  created_at: string;
  reason: string | null;
};

function formatDateTime(value: string) {
  return new Date(value).toLocaleString("en-GB", {
    timeZone: "Asia/Baghdad",
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hour12: true,
  });
}

function labelAction(value: string) {
  return value
    .replaceAll("_", " ")
    .replace(/\b\w/g, (character) => character.toUpperCase());
}

function VoidForm({ id, type }: { id: string; type: "purchase" | "consumption" }) {
  const router = useRouter();
  const action = type === "purchase" ? voidPurchaseBill : voidConsumptionRecord;
  const [state, submit, pending] = useActionState<CorrectionActionState, FormData>(action, initialCorrectionState);
  const [open, setOpen] = useState(false);
  const [confirmed, setConfirmed] = useState(false);
  const trigger = useRef<HTMLButtonElement>(null);
  const reason = useRef<HTMLTextAreaElement>(null);
  const returnFocus = useRef(false);
  const formId = `void-${type}-${id}`;

  useEffect(() => {
    if (state.success) router.refresh();
  }, [state, router]);

  useEffect(() => {
    if (open) {
      reason.current?.focus();
    } else if (returnFocus.current) {
      trigger.current?.focus();
      returnFocus.current = false;
    }
  }, [open]);

  if (!open) {
    return (
      <div>
        <button
          ref={trigger}
          type="button"
          aria-expanded={false}
          onClick={() => setOpen(true)}
          className={`work-button ${styles.dangerButton}`}
        >
          Void {type === "purchase" ? "Bill" : "Consumption"}
        </button>
      </div>
    );
  }

  return (
    <form action={submit} className={styles.voidForm} aria-label={type === "purchase" ? "Void Bill" : "Void Consumption"}>
      <input type="hidden" name="record_id" value={id} />
      <p className={styles.notice}>
        <AlertTriangle size={16} aria-hidden="true" />
        Confirming reverses the stock movement and keeps the original record in audit history.
      </p>
      <div className={styles.field}>
        <label htmlFor={`${formId}-reason`}>Reason for Correction</label>
        <textarea
          id={`${formId}-reason`}
          ref={reason}
          name="reason"
          aria-label="Reason for correction"
          className={styles.input}
          required
          minLength={8}
          maxLength={300}
          rows={3}
          aria-describedby={`${formId}-hint`}
        />
        <p id={`${formId}-hint`} className={styles.fieldHint}>8 to 300 characters</p>
      </div>
      <label className={styles.checkbox}>
        <input type="checkbox" checked={confirmed} onChange={(event) => setConfirmed(event.target.checked)} />
        I understand that this correction will reverse the record&apos;s inventory effect.
      </label>
      <ActionFeedback message={state.message} success={state.success} />
      <div className={styles.voidActions}>
        <button type="submit" disabled={pending || !confirmed || state.success} className={`work-button ${styles.confirmButton}`}>
          {pending ? "Processing..." : "Confirm Void"}
        </button>
        <button
          type="button"
          disabled={pending}
          onClick={() => {
            returnFocus.current = true;
            setOpen(false);
            setConfirmed(false);
          }}
          className="work-button"
        >
          Cancel
        </button>
      </div>
    </form>
  );
}

function CorrectionRow({
  id,
  title,
  type,
  date,
  createdAt,
  voidedAt,
  voidReason,
  currency,
}: {
  id: string;
  title: string;
  type: "purchase" | "consumption";
  date: string;
  createdAt: string;
  voidedAt: string | null;
  voidReason: string | null;
  currency?: string;
}) {
  return (
    <article className={`${styles.panelBody} ${styles.correctionRow}`}>
      <div className={styles.recordHeading}>
        <h3 dir="auto">{title}</h3>
        <span className={styles.state} data-tone={voidedAt ? "neutral" : undefined}>{voidedAt ? "Voided" : "Active"}</span>
      </div>
      <dl className={styles.recordFacts}>
        <div>
          <dt>{type === "purchase" ? "Bill Date" : "Consumption Date"}</dt>
          <dd><time dateTime={date}>{date}</time></dd>
        </div>
        <div>
          <dt>Created</dt>
          <dd><time dateTime={createdAt}>{formatDateTime(createdAt)}</time></dd>
        </div>
        {currency && <div><dt>Currency</dt><dd>{currency}</dd></div>}
        <div className={styles.recordId}>
          <dt>Record ID</dt>
          <dd><code>{id}</code></dd>
        </div>
      </dl>
      {voidedAt ? (
        <div className={styles.note}>
          <p className={styles.meta}>Voided <time dateTime={voidedAt}>{formatDateTime(voidedAt)}</time></p>
          <p className={styles.meta}>Reason · <bdi>{voidReason ?? "Not provided"}</bdi></p>
        </div>
      ) : (
        <VoidForm id={id} type={type} />
      )}
    </article>
  );
}

export default function CorrectionsManager({
  purchases,
  consumptions,
  audit,
}: {
  purchases: CorrectionPurchase[];
  consumptions: CorrectionConsumption[];
  audit: AuditEntry[];
}) {
  return (
    <div className={styles.stack}>
      <PageHeading
        title="Corrections & Audit"
        description="Void incorrect entries and review the audit trail."
        actions={
          <nav aria-label="Page sections" className={styles.sectionLinks}>
            <a className="work-button" href="#purchase-corrections">Purchases</a>
            <a className="work-button" href="#usage-corrections">Consumption</a>
            <a className="work-button" href="#audit-log">Audit trail</a>
          </nav>
        }
      />
      <p className={styles.notice}>
        <AlertTriangle size={17} aria-hidden="true" />
        Voiding permanently reverses a record&apos;s stock movement. The audit trail keeps the original entry.
      </p>

      <div className={styles.correctionsLayout}>
        <section id="purchase-corrections" className={`work-panel ${styles.anchor}`} aria-labelledby="purchase-corrections-heading">
          <header className={styles.panelHeading}>
            <h2 id="purchase-corrections-heading">Purchase Bill Corrections</h2>
          </header>
          {purchases.length === 0 ? (
            <p className={styles.empty}>No purchase bills found.</p>
          ) : (
            purchases.map((bill) => (
              <CorrectionRow
                key={bill.id}
                id={bill.id}
                title={bill.supplier_name || "No supplier"}
                type="purchase"
                date={bill.bill_date}
                createdAt={bill.created_at}
                voidedAt={bill.voided_at}
                voidReason={bill.void_reason}
                currency={bill.currency}
              />
            ))
          )}
        </section>

        <section id="usage-corrections" className={`work-panel ${styles.anchor}`} aria-labelledby="usage-corrections-heading">
          <header className={styles.panelHeading}>
            <h2 id="usage-corrections-heading">Daily Food Consumption Corrections</h2>
          </header>
          {consumptions.length === 0 ? (
            <p className={styles.empty}>No food consumption records found.</p>
          ) : (
            consumptions.map((record) => (
              <CorrectionRow
                key={record.id}
                id={record.id}
                title={labelAction(record.meal)}
                type="consumption"
                date={record.consumption_date}
                createdAt={record.created_at}
                voidedAt={record.voided_at}
                voidReason={record.void_reason}
              />
            ))
          )}
        </section>
      </div>

      <section id="audit-log" className={`work-panel ${styles.anchor}`} aria-labelledby="audit-heading">
        <header className={styles.panelHeading}>
          <h2 id="audit-heading">Recent Audit History</h2>
          {audit.length > 0 && <p>{audit.length} {audit.length === 1 ? "event" : "events"} shown</p>}
        </header>
        {audit.length === 0 ? (
          <p className={styles.empty}>No audit events have been recorded.</p>
        ) : (
          <ol className={styles.auditRows}>
            {audit.map((entry) => (
              <li key={entry.id} className={styles.panelBody}>
                <h3>{labelAction(entry.action)}</h3>
                <time className={styles.meta} dateTime={entry.created_at}>{formatDateTime(entry.created_at)}</time>
                <p className={styles.meta}>By <bdi>{entry.actor_username}</bdi> · {entry.table_name}</p>
                {entry.reason && <p className={styles.note}>Reason · <bdi>{entry.reason}</bdi></p>}
              </li>
            ))}
          </ol>
        )}
      </section>
    </div>
  );
}
