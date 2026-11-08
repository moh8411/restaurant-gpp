"use client";

import { useActionState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { Save } from "lucide-react";
import {
  saveNextBreakfast,
  type NextBreakfastState,
} from "./next-breakfast-actions";

type Props = {
  companyId: string;
  companyName: string;
  date: string;
  iraqi: number | null;
  pakistani: number | null;
};

const initialState: NextBreakfastState = { success: false, message: "" };

export function NextBreakfastForm({
  companyId,
  companyName,
  date,
  iraqi,
  pakistani,
}: Props) {
  const router = useRouter();
  const [state, action, pending] = useActionState(saveNextBreakfast, initialState);

  useEffect(() => {
    if (state.success) router.refresh();
  }, [state.success, router]);

  const recorded = iraqi !== null && pakistani !== null;

  return (
    <form
      action={action}
      className="space-y-4 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5"
    >
      <input type="hidden" name="company_id" value={companyId} />
      <input type="hidden" name="expected_date" value={date} />

      <div className="flex items-center justify-between gap-3">
        <h3 className="font-bold text-slate-900">{companyName}</h3>
        <span
          className={`rounded-full px-2.5 py-1 text-xs font-semibold ${
            recorded
              ? "bg-emerald-50 text-emerald-800"
              : "bg-amber-50 text-amber-800"
          }`}
        >
          {recorded ? "Recorded" : "Not recorded"}
        </span>
      </div>

      <div className="grid grid-cols-2 gap-3">
        <label className="space-y-1 text-sm font-semibold text-slate-700">
          Iraqi
          <input
            type="number"
            name="iraqi"
            min="0"
            max="1000000"
            step="1"
            required
            defaultValue={iraqi ?? ""}
            placeholder="Count"
            className="block w-full rounded-xl border border-slate-200 px-3 py-3 text-base text-slate-900"
          />
        </label>
        <label className="space-y-1 text-sm font-semibold text-slate-700">
          Pakistani
          <input
            type="number"
            name="pakistani"
            min="0"
            max="1000000"
            step="1"
            required
            defaultValue={pakistani ?? ""}
            placeholder="Count"
            className="block w-full rounded-xl border border-slate-200 px-3 py-3 text-base text-slate-900"
          />
        </label>
      </div>

      {recorded && (
        <p className="text-sm text-slate-500">
          Saved total: <strong>{iraqi + pakistani}</strong>
        </p>
      )}

      {state.message && (
        <p
          role="status"
          className={`rounded-xl p-3 text-sm ${
            state.success
              ? "bg-emerald-50 text-emerald-800"
              : "bg-red-50 text-red-700"
          }`}
        >
          {state.message}
        </p>
      )}

      <button
        type="submit"
        disabled={pending}
        className="flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-800 px-4 py-3 text-sm font-semibold text-white transition hover:bg-emerald-900 disabled:opacity-60"
      >
        <Save size={17} />
        {pending ? "Saving..." : recorded ? "Update Breakfast" : "Save Breakfast"}
      </button>
    </form>
  );
}
