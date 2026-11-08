
"use client";

import { SubmissionKeyField } from "@/components/submission-key-field";

import {
  useActionState,
  useEffect,
  useRef,
  useState,
} from "react";


import { useRouter } from "next/navigation";

import {
  ChefHat,
  ClipboardList,
  Plus,
  Trash2,
  PackageMinus,
  CheckCircle2,
  AlertTriangle,
} from "lucide-react";

import {
  createConsumption,
  type ConsumptionActionState,
} from "./actions";

export type ConsumptionFood = {
  food_item_id: string;
  name_ar: string;
  stock_unit: string;
  remaining: number;
  is_active: boolean;
};

export type ConsumptionHistory = {
  id: string;
  consumption_date: string;
  meal: string;
  notes: string | null;
  created_by_username: string;
  items: {
    id: string;
    name_ar: string;
    quantity: number;
    stock_unit: string;
  }[];
};

type ConsumptionLine = {
  key: number;
  food_item_id: string;
  quantity: string;
};

const initialState: ConsumptionActionState = {
  success: false,
  message: "",
  recordId: null,
};

const inputClass =
  "w-full min-w-0 rounded-xl border border-slate-200 " +
  "bg-white px-3 py-3 text-sm text-slate-900 " +
  "outline-none focus:border-emerald-600 " +
  "focus:ring-2 focus:ring-emerald-100";

const meals = [
  { value: "breakfast", label: "Breakfast" },
  { value: "lunch", label: "Lunch" },
  { value: "dinner", label: "Dinner" },
] as const;

function emptyLine(key: number): ConsumptionLine {
  return {
    key,
    food_item_id: "",
    quantity: "",
  };
}

function quantityText(value: number) {
  return new Intl.NumberFormat("en-US", {
    maximumFractionDigits: 3,
  }).format(value);
}

function displayUnit(value: string) {
  return value === "l" ? "L" : value;
}

function mealLabel(value: string) {
  return meals.find((meal) => meal.value === value)
    ?.label ?? value;
}

// =====================================
// NEW CONSUMPTION FORM
// =====================================
function ConsumptionForm({
  foods,
  today,
}: {
  foods: ConsumptionFood[];
  today: string;
}) {
  const router = useRouter();

  const formRef = useRef<HTMLFormElement>(null);
  const nextKey = useRef(1);
  const handledRecord = useRef<string | null>(null);

  const [state, action, pending] = useActionState(
    createConsumption,
    initialState
  );

  const [meal, setMeal] = useState("breakfast");

  const [lines, setLines] = useState<ConsumptionLine[]>([
    emptyLine(0),
  ]);

  const activeFoods = foods.filter(
    (food) => food.is_active
  );

  // Reset after a successful save and reload
  // inventory quantities from the server.
  useEffect(() => {
    if (
      state.success &&
      state.recordId &&
      state.recordId !== handledRecord.current
    ) {
      handledRecord.current = state.recordId;
      formRef.current?.reset();
      setMeal("breakfast");
      setLines([emptyLine(nextKey.current++)]);
      router.refresh();
    }
  }, [state, router]);

  function updateLine(
    key: number,
    patch: Partial<ConsumptionLine>
  ) {
    setLines((previous) =>
      previous.map((line) =>
        line.key === key
          ? { ...line, ...patch }
          : line
      )
    );
  }

  function addLine() {
    if (lines.length >= 30) return;

    setLines((previous) => [
      ...previous,
      emptyLine(nextKey.current++),
    ]);
  }

  function removeLine(key: number) {
    if (lines.length === 1) return;

    setLines((previous) =>
      previous.filter((line) => line.key !== key)
    );
  }

  const totalSelected = lines.filter(
    (line) => line.food_item_id !== ""
  ).length;

  const hasInsufficientStock = lines.some((line) => {
    const food = activeFoods.find(
      (item) => item.food_item_id === line.food_item_id
    );

    return (
      food !== undefined &&
      Number(line.quantity) > Number(food.remaining)
    );
  });
<SubmissionKeyField resetOn={state.recordId} />
  return (
    
    <form ref={formRef} action={action} className="space-y-5">
      {/* Main information */}
      <div className="space-y-5 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
        <div className="flex items-center gap-3">
          <div className="rounded-xl bg-emerald-50 p-3 text-emerald-700">
            <ChefHat size={23} />
          </div>

          <div>
            <h2 className="font-bold text-slate-900">
              New Consumption Record
            </h2>

            <p className="text-xs text-slate-500">
              Select the date and meal.
            </p>
          </div>
        </div>

        <div>
          <label
            htmlFor="consumption-date"
            className="mb-2 block text-sm font-semibold text-slate-700"
          >
            Consumption Date
          </label>

          <input
            id="consumption-date"
            type="date"
            name="consumption_date"
            defaultValue={today}
            max={today}
            required
            className={inputClass}
          />
        </div>

        {/* Meal selection */}
        <div>
          <p className="mb-2 text-sm font-semibold text-slate-700">
            Meal
          </p>

          <div className="grid grid-cols-3 gap-2">
            {meals.map((option) => (
              <button
                key={option.value}
                type="button"
                onClick={() => setMeal(option.value)}
                aria-pressed={meal === option.value}
                className={`rounded-xl border px-2 py-3 text-xs font-semibold transition sm:text-sm ${
                  meal === option.value
                    ? "border-emerald-800 bg-emerald-800 text-white"
                    : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
                }`}
              >
                {option.label}
              </button>
            ))}
          </div>

          <input
            type="hidden"
            name="meal"
            value={meal}
          />
        </div>
      </div>

      {/* Ingredients */}
      <section className="space-y-4">
        <div className="flex items-center justify-between gap-3">
          <div>
            <h2 className="font-bold text-slate-900">
              Food Used
            </h2>

            <p className="text-xs text-slate-500">
              {totalSelected} selected · Maximum 30 items
            </p>
          </div>

          <button
            type="button"
            onClick={addLine}
            disabled={
              lines.length >= 30 ||
              activeFoods.length === 0
            }
            className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2 text-sm font-semibold text-emerald-800 disabled:opacity-50"
          >
            <Plus size={17} />
            Add Food
          </button>
        </div>

        {activeFoods.length === 0 && (
          <div className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-800">
            No active food items available.
            Ask Super Admin to register food items first.
          </div>
        )}

        {lines.map((line, index) => {
          const selectedFood = activeFoods.find(
            (food) =>
              food.food_item_id === line.food_item_id
          );

          const available = Number(
            selectedFood?.remaining ?? 0
          );

          const requested = Number(line.quantity || 0);

          const insufficient =
            selectedFood !== undefined &&
            requested > available;

          return (
            <div
              key={line.key}
              className="space-y-4 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm"
            >
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-bold text-slate-800">
                  Food Item {index + 1}
                </h3>

                <button
                  type="button"
                  onClick={() => removeLine(line.key)}
                  disabled={lines.length === 1}
                  aria-label={`Remove food item ${index + 1}`}
                  className="rounded-lg p-2 text-red-600 hover:bg-red-50 disabled:opacity-30"
                >
                  <Trash2 size={18} />
                </button>
              </div>

              <div>
                <label className="mb-2 block text-sm font-semibold text-slate-700">
                  Food Name
                </label>

                <select
                  value={line.food_item_id}
                  onChange={(event) =>
                    updateLine(line.key, {
                      food_item_id: event.target.value,
                      quantity: "",
                    })
                  }
                  className={inputClass}
                  required
                >
                  <option value="">Select food item</option>

                  {activeFoods.map((food) => {
                    const alreadySelected = lines.some(
                      (other) =>
                        other.key !== line.key &&
                        other.food_item_id ===
                          food.food_item_id
                    );

                    return (
                      <option
                        key={food.food_item_id}
                        value={food.food_item_id}
                        disabled={alreadySelected}
                      >
                        {food.name_ar}
                      </option>
                    );
                  })}
                </select>
              </div>

              {selectedFood && (
                <div className="rounded-xl bg-emerald-50 p-3">
                  <p className="text-xs text-emerald-700">
                    Available Stock
                  </p>

                  <p className="mt-1 text-lg font-bold text-emerald-900">
                    {quantityText(available)}{" "}
                    {displayUnit(selectedFood.stock_unit)}
                  </p>
                </div>
              )}

              <div>
                <label className="mb-2 block text-sm font-semibold text-slate-700">
                  Quantity Used{" "}
                  {selectedFood
                    ? `(${displayUnit(selectedFood.stock_unit)})`
                    : ""}
                </label>

                <input
                  type="number"
                  inputMode="decimal"
                  value={line.quantity}
                  onChange={(event) =>
                    updateLine(line.key, {
                      quantity: event.target.value,
                    })
                  }
                  min="0.001"
                  max="1000000"
                  step="0.001"
                  placeholder="Enter quantity used"
                  required
                  className={inputClass}
                />

                {insufficient && (
                  <p className="mt-2 flex items-center gap-2 text-xs font-medium text-red-700">
                    <AlertTriangle size={16} />
                    Quantity exceeds available stock.
                  </p>
                )}

                {selectedFood &&
                  requested > 0 &&
                  !insufficient && (
                    <p className="mt-2 text-xs text-slate-500">
                      Expected remaining:{" "}
                      {quantityText(available - requested)}{" "}
                      {displayUnit(selectedFood.stock_unit)}
                    </p>
                  )}
              </div>
            </div>
          );
        })}
      </section>

      {/* Notes and save */}
      <div className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
        <div>
          <label className="mb-2 block text-sm font-semibold text-slate-700">
            Notes (Optional)
          </label>

          <textarea
            name="notes"
            rows={3}
            maxLength={500}
            placeholder="Example: Lunch preparation"
            className={inputClass}
          />
        </div>

        <input
          type="hidden"
          name="items_json"
          value={JSON.stringify(
            lines.map((line) => ({
              food_item_id: line.food_item_id,
              quantity: line.quantity,
            }))
          )}
        />

        {state.message && (
          <div
            role="status"
            className={`flex items-start gap-2 rounded-xl p-3 text-sm ${
              state.success
                ? "bg-emerald-50 text-emerald-800"
                : "bg-red-50 text-red-700"
            }`}
          >
            {state.success && (
              <CheckCircle2
                size={18}
                className="shrink-0"
              />
            )}
            {state.message}
          </div>
        )}

        <button
          type="submit"
          disabled={
            pending ||
            activeFoods.length === 0 ||
            hasInsufficientStock
          }
          className="flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-800 px-5 py-4 font-semibold text-white hover:bg-emerald-900 disabled:opacity-50"
        >
          <PackageMinus size={20} />
          {pending
            ? "Saving Consumption..."
            : "Save Consumption"}
        </button>

        <p className="text-center text-xs text-slate-500">
          Saving deducts these food quantities from inventory.
        </p>
      </div>
    </form>
  );
}

// =====================================
// RECENT CONSUMPTION RECORDS
// =====================================
function ConsumptionHistoryList({
  records,
}: {
  records: ConsumptionHistory[];
}) {
  return (
    <section className="space-y-4">
      <div className="flex items-center gap-2">
        <ClipboardList
          size={20}
          className="text-emerald-700"
        />
        <h2 className="text-lg font-bold text-slate-900">
          Recent Consumption
        </h2>
      </div>

      {records.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-6 text-center text-sm text-slate-500">
          No consumption records yet.
        </div>
      ) : (
        records.map((record) => (
          <details
            key={record.id}
            className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm"
          >
            <summary className="cursor-pointer list-none">
              <div className="flex items-center justify-between gap-3">
                <div>
                  <p className="font-bold text-slate-900">
                    {mealLabel(record.meal)}
                  </p>

                  <p className="mt-1 text-xs text-slate-500">
                    {record.consumption_date}
                    {" · "}
                    {record.created_by_username}
                  </p>
                </div>

                <div className="text-right">
                  <p className="font-bold text-emerald-800">
                    {record.items.length} items
                  </p>

                  <p className="mt-1 text-xs text-slate-400">
                    View details
                  </p>
                </div>
              </div>
            </summary>

            <div className="mt-4 space-y-3 border-t border-slate-100 pt-4">
              {record.items.map((item) => (
                <div
                  key={item.id}
                  className="flex items-center justify-between gap-3"
                >
                  <p
                    lang="ar"
                    dir="rtl"
                    className="font-semibold text-slate-800"
                  >
                    {item.name_ar}
                  </p>

                  <p className="text-sm font-semibold text-red-700">
                    -{quantityText(item.quantity)}{" "}
                    {displayUnit(item.stock_unit)}
                  </p>
                </div>
              ))}

              {record.notes && (
                <p className="border-t border-slate-100 pt-3 text-sm text-slate-500">
                  {record.notes}
                </p>
              )}
            </div>
          </details>
        ))
      )}
    </section>
  );
}

// =====================================
// MAIN PAGE
// =====================================

export function ConsumptionManager({
  foods,
  records,
  today,
}: {
  foods: ConsumptionFood[];
  records: ConsumptionHistory[];
  today: string;
}) {

  return (
    <div className="space-y-6">
      <div>
        <p className="text-sm font-semibold text-emerald-700">
          Restaurant Operations
        </p>

        <h1 className="mt-1 text-2xl font-bold text-slate-900 sm:text-3xl">
          Daily Food Consumption
        </h1>

        <p className="mt-2 text-sm text-slate-500">
          Record food used for breakfast, lunch, and dinner.
        </p>
      </div>

      <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,1.2fr)_minmax(300px,0.8fr)]">
        <ConsumptionForm
          foods={foods}
          today={today}
        />

        <ConsumptionHistoryList
          records={records}
        />
      </div>
    </div>
  );
}
