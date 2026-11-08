
"use client";
import { SubmissionKeyField } from "@/components/submission-key-field";
import {
  useActionState,
  useEffect,
  useRef,
  useState,
} from "react";

import {
  Plus,
  ShoppingCart,
  Trash2,
  Receipt,
  PackageCheck,
} from "lucide-react";

import {
  createPurchaseBill,
  type PurchaseActionState,
} from "./actions";

export type FoodChoice = {
  id: string;
  name_ar: string;
  stock_unit: string;
  default_purchase_unit: string;
  default_units_to_stock_unit: number;
  is_active: boolean;
};

export type BillHistory = {
  id: string;
  bill_date: string;
  supplier_name: string | null;
  currency: string;
  usd_to_iqd: number | null;
  total: number;
  items: {
    id: string;
    name_ar: string;
    quantity: number;
    purchase_unit: string;
    stock_quantity: number;
    stock_unit: string;
    line_total: number;
  }[];
};

type PurchaseLine = {
  key: number;
  food_item_id: string;
  quantity: string;
  purchase_unit: string;
  units_to_stock_unit: string;
  unit_price: string;
};

const initialState: PurchaseActionState = {
  success: false,
  message: "",
  billId: null,
};

const inputClass =
  "w-full min-w-0 rounded-xl border border-slate-200 " +
  "bg-white px-3 py-3 text-sm text-slate-900 " +
  "outline-none focus:border-emerald-600 " +
  "focus:ring-2 focus:ring-emerald-100";

function emptyLine(key: number): PurchaseLine {
  return {
    key,
    food_item_id: "",
    quantity: "1",
    purchase_unit: "kg",
    units_to_stock_unit: "1",
    unit_price: "",
  };
}

function purchaseUnits(stockUnit: string) {
  switch (stockUnit) {
    case "kg":
      return ["kg", "g", "box", "bag"];
    case "l":
      return ["l", "ml", "box", "bag"];
    default:
      return ["pcs", "box", "bag"];
  }
}

function conversionFor(
  item: FoodChoice,
  purchaseUnit: string
) {
  if (purchaseUnit === item.default_purchase_unit) {
    return String(item.default_units_to_stock_unit);
  }

  if (purchaseUnit === "g" || purchaseUnit === "ml") {
    return "0.001";
  }

  if (purchaseUnit === "box" || purchaseUnit === "bag") {
    return "";
  }

  return "1";
}

function money(value: number) {
  return new Intl.NumberFormat("en-US", {
    maximumFractionDigits: 4,
  }).format(value);
}

function displayUnit(value: string) {
  return value === "l" ? "L" : value;
}

function PurchaseForm({
  foods,
  today,
}: {
  foods: FoodChoice[];
  today: string;
}) {
  const [state, action, pending] = useActionState(
    createPurchaseBill,
    initialState
  );

  const formRef = useRef<HTMLFormElement>(null);
  const nextKey = useRef(1);

  const [currency, setCurrency] = useState<
    "IQD" | "USD"
  >("IQD");

  const [rate, setRate] = useState("");

  const [lines, setLines] = useState<PurchaseLine[]>([
    emptyLine(0),
  ]);

  const activeFoods = foods.filter(
    (item) => item.is_active
  );

  // Clear the form only after a successful save.

useEffect(() => {
  if (!state.success || !state.billId) return;

  const frame = window.requestAnimationFrame(() => {
    formRef.current?.reset();

    setCurrency("IQD");
    setRate("");
    setLines([emptyLine(nextKey.current++)]);
  });

  return () => {
    window.cancelAnimationFrame(frame);
  };
}, [state]);


  function updateLine(
    key: number,
    patch: Partial<PurchaseLine>
  ) {
    setLines((previous) =>
      previous.map((line) =>
        line.key === key
          ? { ...line, ...patch }
          : line
      )
    );
  }

  function selectFood(key: number, foodId: string) {
    const food = activeFoods.find(
      (item) => item.id === foodId
    );

    if (!food) {
      updateLine(key, {
        food_item_id: "",
        purchase_unit: "kg",
        units_to_stock_unit: "1",
      });
      return;
    }

    updateLine(key, {
      food_item_id: food.id,
      purchase_unit: food.default_purchase_unit,
      units_to_stock_unit: String(
        food.default_units_to_stock_unit
      ),
    });
  }

  function changeUnit(
    line: PurchaseLine,
    newUnit: string
  ) {
    const food = activeFoods.find(
      (item) => item.id === line.food_item_id
    );

    if (!food) return;

    updateLine(line.key, {
      purchase_unit: newUnit,
      units_to_stock_unit: conversionFor(food, newUnit),
    });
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

  const billTotal = lines.reduce((sum, line) => {
    const quantity = Number(line.quantity);
    const price = Number(line.unit_price);

    if (
      !Number.isFinite(quantity) ||
      !Number.isFinite(price)
    ) {
      return sum;
    }

    return sum + quantity * price;
  }, 0);

  const rateNumber = Number(rate);

  return (
    <form
      ref={formRef}
      action={action}
      className="space-y-5"
    >
      <SubmissionKeyField resetOn={state.billId} />
      <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
        <div className="mb-5 flex items-center gap-3">
          <div className="rounded-xl bg-emerald-50 p-3 text-emerald-700">
            <Receipt size={22} />
          </div>

          <div>
            <h2 className="font-bold text-slate-900">
              New Purchase Bill
            </h2>
            <p className="text-xs text-slate-500">
              Enter food purchases and costs.
            </p>
          </div>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className="mb-2 block text-sm font-medium">
              Bill Date
            </label>

            <input
              type="date"
              name="bill_date"
              defaultValue={today}
              required
              className={inputClass}
            />
          </div>

          <div>
            <label className="mb-2 block text-sm font-medium">
              Supplier
            </label>

            <input
              type="text"
              name="supplier_name"
              placeholder="Example: Local Market"
              maxLength={120}
              className={inputClass}
            />
          </div>

          <div>
            <label className="mb-2 block text-sm font-medium">
              Currency
            </label>

            <select
              name="currency"
              value={currency}
              onChange={(e) =>
                setCurrency(
                  e.target.value as "IQD" | "USD"
                )
              }
              className={inputClass}
            >
              <option value="IQD">Iraqi Dinar (IQD)</option>
              <option value="USD">US Dollar (USD)</option>
            </select>
          </div>

          {currency === "USD" && (
            <div>
              <label className="mb-2 block text-sm font-medium">
                USD to IQD Rate
              </label>

              <input
                name="usd_to_iqd"
                type="number"
                min="0.0001"
                step="0.0001"
                max="10000000"
                value={rate}
                onChange={(e) => setRate(e.target.value)}
                placeholder="IQD per 1 USD"
                required
                className={inputClass}
              />

              <p className="mt-1 text-xs text-slate-500">
                Enter the exchange rate used for this bill.
              </p>
            </div>
          )}
        </div>
      </div>

      {/* Food item rows */}
      <section className="space-y-4">
        <div className="flex items-center justify-between gap-3">
          <div>
            <h2 className="font-bold text-slate-900">
              Purchased Items
            </h2>
            <p className="text-xs text-slate-500">
              {lines.length} of 30 items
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
            Add Item
          </button>
        </div>

        {activeFoods.length === 0 && (
          <div className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-800">
            No active food items are available.
            Ask the Super Admin to register food items first.
          </div>
        )}

        {lines.map((line, index) => {
          const food = activeFoods.find(
            (item) => item.id === line.food_item_id
          );

          const isPackage =
            line.purchase_unit === "box" ||
            line.purchase_unit === "bag";

          const lineTotal =
            Number(line.quantity || 0) *
            Number(line.unit_price || 0);

          const stockReceived =
            Number(line.quantity || 0) *
            Number(line.units_to_stock_unit || 0);

          return (
            <div
              key={line.key}
              className="space-y-4 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5"
            >
              <div className="flex items-center justify-between">
                <h3 className="font-semibold text-slate-800">
                  Item {index + 1}
                </h3>

                <button
                  type="button"
                  onClick={() => removeLine(line.key)}
                  disabled={lines.length === 1}
                  aria-label={`Remove item ${index + 1}`}
                  className="rounded-lg p-2 text-red-600 hover:bg-red-50 disabled:opacity-30"
                >
                  <Trash2 size={18} />
                </button>
              </div>

              <div>
                <label className="mb-2 block text-sm font-medium">
                  Food Item
                </label>

                <select
                  value={line.food_item_id}
                  onChange={(e) =>
                    selectFood(line.key, e.target.value)
                  }
                  required
                  className={inputClass}
                >
                  <option value="">Select food item</option>

                  {activeFoods.map((item) => (
                    <option key={item.id} value={item.id}>
                      {item.name_ar}
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-2 block text-sm font-medium">
                    Quantity
                  </label>

                  <input
                    type="number"
                    value={line.quantity}
                    onChange={(e) =>
                      updateLine(line.key, {
                        quantity: e.target.value,
                      })
                    }
                    min="0.001"
                    max="1000000"
                    step="0.001"
                    required
                    className={inputClass}
                  />
                </div>

                <div>
                  <label className="mb-2 block text-sm font-medium">
                    Purchase Unit
                  </label>

                  <select
                    value={line.purchase_unit}
                    disabled={!food}
                    onChange={(e) =>
                      changeUnit(line, e.target.value)
                    }
                    className={inputClass}
                  >
                    {(food
                      ? purchaseUnits(food.stock_unit)
                      : ["kg"]
                    ).map((unit) => (
                      <option key={unit} value={unit}>
                        {displayUnit(unit)}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="mb-2 block text-sm font-medium">
                    Unit Conversion
                  </label>

                  <input
                    type="number"
                    value={line.units_to_stock_unit}
                    onChange={(e) =>
                      updateLine(line.key, {
                        units_to_stock_unit:
                          e.target.value,
                      })
                    }
                    readOnly={!isPackage}
                    min="0.0001"
                    max="1000000"
                    step="0.0001"
                    required
                    className={`${inputClass} ${
                      !isPackage ? "bg-slate-50" : ""
                    }`}
                  />

                  <p className="mt-1 text-xs text-slate-500">
                    1 {line.purchase_unit} ={" "}
                    {line.units_to_stock_unit || "?"}{" "}
                    {food
                      ? displayUnit(food.stock_unit)
                      : "stock units"}
                  </p>
                </div>

                <div>
                  <label className="mb-2 block text-sm font-medium">
                    Price per Unit ({currency})
                  </label>

                  <input
                    type="number"
                    value={line.unit_price}
                    onChange={(e) =>
                      updateLine(line.key, {
                        unit_price: e.target.value,
                      })
                    }
                    min="0"
                    max="10000000000"
                    step="0.0001"
                    placeholder="0"
                    required
                    className={inputClass}
                  />
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-emerald-50 px-4 py-3">
                <div className="text-xs text-emerald-800">
                  <PackageCheck
                    size={16}
                    className="mb-1"
                  />
                  Stock received:{" "}
                  <strong>
                    {money(stockReceived)}{" "}
                    {food
                      ? displayUnit(food.stock_unit)
                      : ""}
                  </strong>
                </div>

                <div className="text-right">
                  <p className="text-xs text-emerald-700">
                    Line Total
                  </p>
                  <p className="font-bold text-emerald-950">
                    {money(lineTotal)} {currency}
                  </p>
                </div>
              </div>
            </div>
          );
        })}
      </section>

      {/* Bill totals */}
      <div className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
        <div>
          <label className="mb-2 block text-sm font-medium">
            Notes (Optional)
          </label>

          <textarea
            name="notes"
            rows={2}
            maxLength={500}
            placeholder="Additional information about this bill"
            className={inputClass}
          />
        </div>

        <div className="flex items-center justify-between gap-3 border-t border-slate-100 pt-4">
          <span className="font-semibold text-slate-700">
            Grand Total
          </span>

          <span className="text-xl font-bold text-emerald-900">
            {money(billTotal)} {currency}
          </span>
        </div>

        {currency === "USD" && rateNumber > 0 && (
          <div className="flex items-center justify-between gap-3 text-sm">
            <span className="text-slate-500">
              IQD Equivalent
            </span>
            <span className="font-semibold text-slate-700">
              {money(billTotal * rateNumber)} IQD
            </span>
          </div>
        )}

        {/* Send all purchase lines as structured JSON. */}
        <input
          type="hidden"
          name="items_json"
          value={JSON.stringify(
            lines.map((line) => ({
              food_item_id: line.food_item_id,
              quantity: line.quantity,
              purchase_unit: line.purchase_unit,
              units_to_stock_unit:
                line.units_to_stock_unit,
              unit_price: line.unit_price,
            }))
          )}
        />

        {state.message && (
          <div
            role="status"
            className={`rounded-xl p-3 text-sm ${
              state.success
                ? "bg-emerald-50 text-emerald-800"
                : "bg-red-50 text-red-700"
            }`}
          >
            {state.message}
          </div>
        )}

        <button
          type="submit"
          disabled={
            pending ||
            activeFoods.length === 0
          }
          className="flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-800 px-5 py-4 font-semibold text-white hover:bg-emerald-900 disabled:opacity-50"
        >
          <ShoppingCart size={20} />
          {pending ? "Saving Bill..." : "Save Purchase Bill"}
        </button>

        <p className="text-center text-xs text-slate-400">
          Amounts shown above are previews.
          Final totals are calculated from saved database values.
        </p>
      </div>
    </form>
  );
}

// Recent saved bills
function PurchaseHistory({
  bills,
}: {
  bills: BillHistory[];
}) {
  return (
    <section className="space-y-4">
      <div>
        <h2 className="text-lg font-bold text-slate-900">
          Recent Purchase Bills
        </h2>
        <p className="text-sm text-slate-500">
          Most recent 20 bills you can access.
        </p>
      </div>

      {bills.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-6 text-center text-sm text-slate-500">
          No purchase bills yet.
        </div>
      ) : (
        bills.map((bill) => (
          <details
            key={bill.id}
            className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm"
          >
            <summary className="cursor-pointer list-none">
              <div className="flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <p className="font-semibold text-slate-900">
                    {bill.supplier_name || "No supplier"}
                  </p>
                  <p className="mt-1 text-xs text-slate-500">
                    {bill.bill_date} · {bill.items.length} item(s)
                  </p>
                </div>

                <div className="text-right">
                  <p className="font-bold text-emerald-900">
                    {money(bill.total)} {bill.currency}
                  </p>
                  <p className="text-xs text-slate-400">
                    View details
                  </p>
                </div>
              </div>
            </summary>

            <div className="mt-4 space-y-3 border-t border-slate-100 pt-4">
              {bill.items.map((item) => (
                <div
                  key={item.id}
                  className="flex items-center justify-between gap-3 text-sm"
                >
                  <div>
                    <p
                      lang="ar"
                      dir="rtl"
                      className="font-semibold text-slate-800"
                    >
                      {item.name_ar}
                    </p>
                    <p className="text-xs text-slate-500">
                      {item.quantity} {item.purchase_unit}
                      {" · "}
                      +{money(item.stock_quantity)}{" "}
                      {displayUnit(item.stock_unit)}
                    </p>
                  </div>

                  <p className="font-semibold text-slate-800">
                    {money(item.line_total)}
                  </p>
                </div>
              ))}

              {bill.currency === "USD" &&
                bill.usd_to_iqd !== null && (
                  <p className="border-t border-slate-100 pt-3 text-xs text-slate-600">
                    Rate: 1 USD ={" "}
                    {money(bill.usd_to_iqd)} IQD
                    <span className="block mt-1 font-semibold">
                      Equivalent:{" "}
                      {money(
                        bill.total * bill.usd_to_iqd
                      )} IQD
                    </span>
                  </p>
                )}
            </div>
          </details>
        ))
      )}
    </section>
  );
}

export default function PurchaseManager({
  foods,
  bills,
  today,
}: {
  foods: FoodChoice[];
  bills: BillHistory[];
  today: string;
}) {
  return (
    <div className="space-y-6">
      <div>
        <p className="text-sm font-semibold text-emerald-700">
          Restaurant Operations
        </p>
        <h1 className="mt-1 text-2xl font-bold text-slate-900 sm:text-3xl">
          Purchases
        </h1>
        <p className="mt-2 text-sm text-slate-500">
          Record food bills, expenses, and incoming stock.
        </p>
      </div>

      <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,1.3fr)_minmax(320px,0.7fr)]">
        <PurchaseForm foods={foods} today={today} />
        <PurchaseHistory bills={bills} />
      </div>
    </div>
  );
}
