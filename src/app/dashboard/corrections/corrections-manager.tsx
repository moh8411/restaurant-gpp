
"use client";

import {
  useActionState,
  useEffect,
  useState,
} from "react";

import { useRouter } from "next/navigation";

import {
  AlertTriangle,
  CheckCircle2,
  ClipboardList,
  History,
  PackageMinus,
  Receipt,
  ShieldCheck,
  XCircle,
} from "lucide-react";

import {
  voidConsumptionRecord,
  voidPurchaseBill,
  type CorrectionActionState,
} from "./actions";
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

function VoidForm({
  id,
  type,
}: {
  id: string;
  type: "purchase" | "consumption";
}) {
  const router = useRouter();

  const action =
    type === "purchase"
      ? voidPurchaseBill
      : voidConsumptionRecord;

  const [state, submit, pending] = useActionState<
    CorrectionActionState,
    FormData
  >(action, initialCorrectionState);

  const [open, setOpen] = useState(false);
  const [confirmed, setConfirmed] = useState(false);

  useEffect(() => {
    if (state.success) {
      router.refresh();
    }
  }, [state, router]);

  return (
    <div className="space-y-3">
      {!open ? (
        <button
          type="button"
          onClick={() => setOpen(true)}
          className="rounded-xl border border-red-200 bg-red-50 px-4 py-2.5 text-sm font-semibold text-red-800 hover:bg-red-100"
        >
          Void {type === "purchase" ? "Bill" : "Consumption"}
        </button>
      ) : (
        <form
          action={submit}
          className="space-y-3 rounded-xl border border-red-200 bg-red-50 p-4"
        >
          <input
            type="hidden"
            name="record_id"
            value={id}
          />

          <div className="flex items-start gap-2 text-sm text-red-800">
            <AlertTriangle
              size={18}
              className="mt-0.5 shrink-0"
            />

            <p>
              This will cancel the record and reverse
              its stock impact. The original record
              will remain in audit history.
            </p>
          </div>

          <div>
            <label
              htmlFor={`reason-${id}`}
              className="mb-2 block text-sm font-semibold text-slate-800"
            >
              Reason for Correction
            </label>

            <textarea
              id={`reason-${id}`}
              name="reason"
              required
              minLength={8}
              maxLength={300}
              rows={3}
              placeholder="Example: Incorrect ingredient quantity entered"
              className="w-full rounded-xl border border-slate-200 bg-white px-3 py-3 text-sm text-slate-900 outline-none focus:border-red-400"
            />
          </div>

          <label className="flex cursor-pointer items-start gap-3 text-sm text-slate-700">
            <input
              type="checkbox"
              checked={confirmed}
              onChange={(event) =>
                setConfirmed(event.target.checked)
              }
              className="mt-1 h-4 w-4"
            />


            I understand that this correction will
            reverse the record&apos;s inventory effect.

          </label>

          {state.message && (
            <div
              role="status"
              className={`rounded-lg p-3 text-sm ${state.success
                ? "bg-emerald-100 text-emerald-900"
                : "bg-white text-red-700"
                }`}
            >
              {state.message}
            </div>
          )}

          <div className="flex flex-wrap gap-2">
            <button
              type="submit"
              disabled={pending || !confirmed || state.success}
              className="rounded-xl bg-red-700 px-4 py-2.5 text-sm font-semibold text-white hover:bg-red-800 disabled:opacity-50"
            >
              {pending
                ? "Processing..."
                : "Confirm Void"}
            </button>

            <button
              type="button"
              disabled={pending}
              onClick={() => {
                setOpen(false);
                setConfirmed(false);
              }}
              className="rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700"
            >
              Cancel
            </button>
          </div>
        </form>
      )}
    </div>
  );
}

function Status({
  voided,
}: {
  voided: boolean;
}) {
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-semibold ${voided
        ? "bg-slate-100 text-slate-600"
        : "bg-emerald-50 text-emerald-800"
        }`}
    >
      {voided ? (
        <XCircle size={13} />
      ) : (
        <CheckCircle2 size={13} />
      )}

      {voided ? "Voided" : "Active"}
    </span>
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
    <div className="space-y-7">
      <div>
        <p className="text-sm font-semibold text-emerald-700">
          Super Admin
        </p>

        <div className="mt-2 flex items-center gap-3">
          <div className="rounded-xl bg-emerald-50 p-3 text-emerald-800">
            <ShieldCheck size={25} />
          </div>

          <div>
            <h1 className="text-2xl font-bold text-slate-900 sm:text-3xl">
              Corrections & Audit
            </h1>

            <p className="mt-1 text-sm text-slate-500">
              Correct mistakes without deleting transaction history.
            </p>
          </div>
        </div>
      </div>

      {/* Purchase corrections */}
      <section className="space-y-4">
        <div className="flex items-center gap-2">
          <Receipt size={22} className="text-emerald-800" />
          <h2 className="text-lg font-bold text-slate-900">
            Purchase Bill Corrections
          </h2>
        </div>

        {purchases.length === 0 ? (
          <p className="rounded-2xl border bg-white p-5 text-sm text-slate-500">
            No purchase bills found.
          </p>
        ) : (
          <div className="grid items-start gap-4 xl:grid-cols-2">
            {purchases.map((bill) => (
              <article
                key={bill.id}
                className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="text-sm font-bold text-slate-900">
                    {bill.supplier_name}
                  </p>
                  <Status voided={!!bill.voided_at} />
                </div>

                <div className="flex flex-wrap gap-3 text-xs text-slate-500">
                  <span>Date: {bill.bill_date}</span>
                  <span>Currency: {bill.currency}</span>
                </div>

                <div className="flex flex-wrap gap-3 text-xs text-slate-500">
                  <span>Date: {bill.bill_date}</span>
                  <span>Currency: {bill.currency}</span>
                </div>

                {/* Purchase Bill Creation Date and Record ID */}
                <div className="space-y-1 rounded-lg bg-slate-50 p-3 text-xs text-slate-600">
                  <p>
                    Created: {formatDateTime(bill.created_at)}
                  </p>

                  <p className="break-all">
                    Record ID: {bill.id}
                  </p>
                </div>

                {bill.voided_at ? (
                  <div className="rounded-xl bg-slate-50 p-3 text-sm text-slate-600">
                    <p>
                      Voided: {formatDateTime(bill.voided_at)}
                    </p>

                    <p className="mt-2">
                      Reason: {bill.void_reason ?? "Not provided"}
                    </p>
                  </div>
                ) : (
                  <VoidForm
                    id={bill.id}
                    type="purchase"
                  />
                )}

                {bill.voided_at ? (
                  <div className="rounded-xl bg-slate-50 p-3 text-sm text-slate-600">
                    <p>
                      Voided: {formatDateTime(bill.voided_at)}
                    </p>
                    <p className="mt-2">
                      Reason: {bill.void_reason ?? "Not provided"}
                    </p>
                  </div>
                ) : (
                  <VoidForm
                    id={bill.id}
                    type="purchase"
                  />
                )}
              </article>
            ))}
          </div>

        )}
      </section>

      {/* Consumption corrections */}
      <section className="space-y-4">
        <div className="flex items-center gap-2">
          <PackageMinus
            size={22}
            className="text-emerald-800"
          />

          <h2 className="text-lg font-bold text-slate-900">
            Daily Food Consumption Corrections
          </h2>
        </div>

        {consumptions.length === 0 ? (
          <p className="rounded-2xl border bg-white p-5 text-sm text-slate-500">
            No food consumption records found.
          </p>
        ) : (
          <div className="grid items-start gap-4 xl:grid-cols-2">
            {consumptions.map((record) => (
              <article
                key={record.id}
                className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="text-sm font-bold capitalize text-slate-900">
                    {record.meal}
                  </p>
                  <Status voided={!!record.voided_at} />
                </div>

                <p className="text-xs text-slate-500">
                  Date: {record.consumption_date}
                </p>

                <div className="space-y-1 rounded-lg bg-slate-50 p-3 text-xs text-slate-600">
                  <p>
                    Created: {formatDateTime(record.created_at)}
                  </p>
                  <p className="break-all">
                    Record ID: {record.id}
                  </p>
                </div>

                {record.voided_at ? (
                  <div className="rounded-xl bg-slate-50 p-3 text-sm text-slate-600">
                    <p>
                      Voided: {formatDateTime(record.voided_at)}
                    </p>
                    <p className="mt-2">
                      Reason: {record.void_reason ?? "Not provided"}
                    </p>
                  </div>
                ) : (
                  <VoidForm
                    id={record.id}
                    type="consumption"
                  />
                )}
              </article>
            ))}
          </div>
        )}
      </section>

      {/* Audit history */}
      <section className="space-y-4">
        <div className="flex items-center gap-2">
          <History
            size={22}
            className="text-emerald-800"
          />
          <h2 className="text-lg font-bold text-slate-900">
            Recent Audit History
          </h2>
        </div>

        <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
          {audit.length === 0 ? (
            <p className="p-5 text-sm text-slate-500">
              No audit events have been recorded.
            </p>
          ) : (
            <div className="divide-y divide-slate-100">
              {audit.map((entry) => (
                <div
                  key={entry.id}
                  className="space-y-2 p-4"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <ClipboardList
                        size={17}
                        className="text-emerald-700"
                      />

                      <p className="text-sm font-semibold text-slate-900">
                        {labelAction(entry.action)}
                      </p>
                    </div>

                    <span className="text-xs text-slate-500">
                      {formatDateTime(entry.created_at)}
                    </span>
                  </div>

                  <p className="text-xs text-slate-500">
                    By {entry.actor_username}
                    {" · "}
                    {entry.table_name}
                  </p>

                  {entry.reason && (
                    <p className="rounded-lg bg-slate-50 p-3 text-sm text-slate-600">
                      Reason: {entry.reason}
                    </p>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      </section>

      <div className="rounded-2xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
        <div className="flex items-start gap-2">
          <AlertTriangle
            size={19}
            className="mt-0.5 shrink-0"
          />

          <p>
            Voiding a record is a permanent correction action.
            The original record remains stored, but a voided
            record cannot be voided a second time.
          </p>
        </div>
      </div>
    </div>
  );
}
