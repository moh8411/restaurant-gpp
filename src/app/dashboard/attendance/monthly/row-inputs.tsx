"use client";

import { useState, type FormEvent } from "react";
import { saveMonthlyRow } from "./save-row";

type Nationality = "iraqi" | "pakistani";
const nationalities: Nationality[] = ["iraqi", "pakistani"];

export function RowInputs({ date, meal, editable, companies }: {
  date: string;
  meal: "breakfast" | "lunch" | "dinner";
  editable: boolean;
  companies: { id: string; name: string; iraqi: number | null; pakistani: number | null }[];
}) {
  const [pending, setPending] = useState(false);
  const [message, setMessage] = useState("");
  const [saveFailed, setSaveFailed] = useState(false);
  const [draft, setDraft] = useState<Record<string, string>>({});
  const formId = `attendance-${date}-${meal}`;

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending) return;
    const changes = companies.flatMap(({ id }) => {
      const iraqi = draft[id + "-iraqi"];
      const pakistani = draft[id + "-pakistani"];
      return iraqi === undefined && pakistani === undefined ? [] : [{
        company: id,
        iraqi: iraqi === undefined ? undefined : Number(iraqi),
        pakistani: pakistani === undefined ? undefined : Number(pakistani),
      }];
    });
    if (!changes.length) return;
    setPending(true);
    setMessage("");
    try {
      const result = await saveMonthlyRow(date, meal, changes);
      setDraft((current) => {
        const remaining = { ...current };
        for (const company of result.saved) {
          delete remaining[company + "-iraqi"];
          delete remaining[company + "-pakistani"];
        }
        return remaining;
      });
      setSaveFailed(result.saved.length !== changes.length);
      setMessage(result.message);
    } catch {
      setSaveFailed(true);
      setMessage("Could not save attendance. Please retry.");
    } finally {
      setPending(false);
    }
  }

  const cells = companies.flatMap((company) => nationalities.map((nationality) => {
      const key = company.id + "-" + nationality;
      const original = String(company[nationality] ?? "");
      return <td key={key} className="matrix-count border-b border-s border-slate-200 px-2 py-1.5 text-center tabular-nums">
        {editable ? <input form={formId} type="number" inputMode="numeric" min={0} max={1000000} step={1}
          required={key in draft} disabled={pending} placeholder="—" value={draft[key] ?? original}
          aria-label={`${company.name}, ${date}, ${meal}, ${nationality}`}
          onChange={(event) => {
            const value = event.target.value;
            setMessage("");
            setDraft((current) => {
              const next = { ...current };
              if (value === original) delete next[key];
              else next[key] = value;
              return next;
            });
          }}
          className={`min-h-11 w-20 rounded-md border px-1 text-center focus:border-emerald-700 sm:w-24 ${
            key in draft ? "border-amber-500 bg-amber-50" : "border-slate-200 bg-white"
          }`} />
          : company[nationality] ?? "—"}
      </td>;
  }));

  const action = (
    <td className="attendance-matrix-action border-b border-s border-slate-200 px-3 py-1.5 text-center">
      {editable ? <form id={formId} onSubmit={save}>
        <button type="submit" disabled={pending || !Object.keys(draft).length}
          aria-label={`Save ${meal} attendance for ${date}`}
          className="work-button work-primary">{pending ? "Saving…" : "Save"}</button>
        <p role={message && saveFailed ? "alert" : "status"} className={`mt-1 whitespace-normal text-xs ${saveFailed ? "text-red-800" : "text-emerald-800"}`}>{message}</p>
      </form> : <span className="text-xs text-slate-500">Not due</span>}
    </td>
  );

  return <>{cells}{action}</>;
}
