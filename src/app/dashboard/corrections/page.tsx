import { PageHeading } from "@/components/page-heading";
import { Suspense } from "react";
import { connection } from "next/server";

import { createClient } from "@/lib/supabase/server";
import { requireSuperAdmin } from "@/lib/auth/require-super-admin";

import CorrectionsManager, {
  type CorrectionPurchase,
  type CorrectionConsumption,
  type AuditEntry,
} from "./corrections-manager";

import styles from "../purchases/transactions.module.css";

async function CorrectionsContent() {
  await connection();
  await requireSuperAdmin();

  const supabase = await createClient();

  // Load recent records and audit events.
  const [
    billsResult,
    consumptionResult,
    auditResult,
  ] = await Promise.all([
    supabase
      .from("purchase_bills")
      .select(
        "id, bill_date, supplier_name, currency, voided_at, void_reason, created_at"
      )
      
      .order("created_at", { ascending: false })
      .limit(30),

    supabase
      .from("consumption_records")
      .select(
        "id, consumption_date, meal, voided_at, void_reason, created_at"
      )
      
      .order("created_at", { ascending: false })
      .limit(30),

    supabase
      .from("audit_logs")
      .select(
        "id, action, table_name, actor_id, details, created_at"
      )
      .order("created_at", { ascending: false })
      .limit(50),
  ]);

  if (
    billsResult.error ||
    consumptionResult.error ||
    auditResult.error
  ) {
    console.error("Corrections page loading failed:", {
      bills: billsResult.error?.message,
      consumption: consumptionResult.error?.message,
      audit: auditResult.error?.message,
    });

    return (
      <div className={styles.stack}>
        <PageHeading title="Corrections & Audit" />
        <p className={styles.notice} data-tone="error" role="alert">Unable to load correction records.</p>
      </div>
    );
  }

  const purchases: CorrectionPurchase[] =
    (billsResult.data ?? []).map((bill) => ({
      id: bill.id,
      bill_date: bill.bill_date,
      supplier_name: bill.supplier_name,
      currency: bill.currency,
      voided_at: bill.voided_at,
      void_reason: bill.void_reason,
      created_at: bill.created_at,
    }));

  const consumptions: CorrectionConsumption[] =
    (consumptionResult.data ?? []).map(
      (record) => ({
        id: record.id,
        consumption_date: record.consumption_date,
        meal: record.meal,
        voided_at: record.voided_at,
        void_reason: record.void_reason,
        created_at: record.created_at,
      })
    );

  // Read usernames of the users who created
  // recent audit events.
  const logs = auditResult.data ?? [];

  const actorIds = [
    ...new Set(
      logs
        .map((entry) => entry.actor_id)
        .filter(
          (id): id is string =>
            typeof id === "string"
        )
    ),
  ];

  const actorNames = new Map<string, string>();

  if (actorIds.length > 0) {
    const { data: actors, error } = await supabase
      .from("profiles")
      .select("id, username")
      .in("id", actorIds);

    if (error) {
      console.error(
        "Audit username lookup failed:",
        error.message
      );
    }

    for (const actor of actors ?? []) {
      actorNames.set(actor.id, actor.username);
    }
  }

  const audit: AuditEntry[] = logs.map((entry) => {
    const details = entry.details;

    let reason: string | null = null;

    if (
      details &&
      typeof details === "object" &&
      !Array.isArray(details) &&
      "reason" in details &&
      typeof details.reason === "string"
    ) {
      reason = details.reason;
    }

    return {
      id: String(entry.id),
      action: entry.action,
      table_name: entry.table_name,
      actor_username:
        actorNames.get(entry.actor_id ?? "") ??
        "Unknown Staff",
      created_at: entry.created_at,
      reason,
    };
  });

  return (
    <CorrectionsManager
      purchases={purchases}
      consumptions={consumptions}
      audit={audit}
    />
  );
}

function CorrectionsLoading() {
  return (
    <div className={styles.stack}>
      <PageHeading title="Corrections & Audit" />
      <p className={`work-panel ${styles.empty}`} role="status">Loading correction records and audit history…</p>
    </div>
  );
}

export default function CorrectionsPage() {
  return (
    <Suspense fallback={<CorrectionsLoading />}>
      <CorrectionsContent />
    </Suspense>
  );
}
