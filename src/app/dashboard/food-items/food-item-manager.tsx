
"use client";

import { useActionState, useState } from "react";
import {
  Apple,
  CheckCircle2,
  CircleOff,
  PackagePlus,
  Pencil,
  Search,
  X,
} from "lucide-react";

import {
  createFoodItem,
  updateFoodItem,
  setFoodItemStatus,
  type FoodActionState,
} from "./actions";

type StockUnit = "kg" | "l" | "pcs";

export type FoodItem = {
  id: string;
  name_ar: string;
  stock_unit: StockUnit;
  default_purchase_unit: string;
  default_units_to_stock_unit: number;
  low_stock_threshold: number;
  is_active: boolean;
  created_at: string;
};

const initialState: FoodActionState = {
  success: false,
  message: "",
};

const inputClass =
  "w-full rounded-xl border border-slate-200 " +
  "bg-white px-3 py-3 text-sm text-slate-900 " +
  "outline-none focus:border-emerald-600 " +
  "focus:ring-2 focus:ring-emerald-100";

const unitLabels: Record<string, string> = {
  kg: "Kilogram (kg)",
  g: "Gram (g)",
  l: "Liter (L)",
  ml: "Milliliter (ml)",
  pcs: "Piece (pcs)",
  box: "Box",
  bag: "Bag",
};

function allowedPurchaseUnits(unit: StockUnit) {
  if (unit === "kg") {
    return ["kg", "g", "box", "bag"];
  }

  if (unit === "l") {
    return ["l", "ml", "box", "bag"];
  }

  return ["pcs", "box", "bag"];
}

function fixedConversion(stock: StockUnit, purchase: string) {
  if (stock === "kg" && purchase === "g") return 0.001;
  if (stock === "l" && purchase === "ml") return 0.001;
  return 1;
}

function Feedback({ state }: { state: FoodActionState }) {
  if (!state.message) return null;

  return (
    <p
      role="status"
      className={`rounded-xl px-3 py-2 text-sm ${
        state.success
          ? "bg-emerald-50 text-emerald-800"
          : "bg-red-50 text-red-700"
      }`}
    >
      {state.message}
    </p>
  );
}

// Form used for creating and editing items.
function FoodItemForm({
  item,
}: {
  item?: FoodItem;
}) {
  const isEditing = Boolean(item);

  const [stockUnit, setStockUnit] = useState<StockUnit>(
    item?.stock_unit ?? "kg"
  );

  const [purchaseUnit, setPurchaseUnit] = useState(
    item?.default_purchase_unit ?? "kg"
  );

  const [conversion, setConversion] = useState(
    String(item?.default_units_to_stock_unit ?? 1)
  );

  const [state, action, pending] = useActionState(
    isEditing ? updateFoodItem : createFoodItem,
    initialState
  );

  const isPackage =
    purchaseUnit === "box" || purchaseUnit === "bag";

  function changeStockUnit(unit: StockUnit) {
    setStockUnit(unit);
    setPurchaseUnit(unit);
    setConversion("1");
  }

  function changePurchaseUnit(unit: string) {
    setPurchaseUnit(unit);

    if (unit === "box" || unit === "bag") {
      setConversion("");
    } else {
      setConversion(String(fixedConversion(stockUnit, unit)));
    }
  }

  return (
    <form
      action={action}
      className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"
    >
      {item && (
        <input
          type="hidden"
          name="itemId"
          value={item.id}
        />
      )}

      <div className="flex items-center gap-3">
        <div className="rounded-xl bg-emerald-50 p-3 text-emerald-700">
          <PackagePlus size={22} />
        </div>

        <div>
          <h2 className="font-bold text-slate-900">
            {isEditing ? "Edit Food Item" : "Add Food Item"}
          </h2>
          <p className="text-xs text-slate-500">
            Arabic name and measurement units
          </p>
        </div>
      </div>

      {/* Arabic name */}
      <div>
        <label
          htmlFor={item ? `name-${item.id}` : "new-name"}
          className="mb-2 block text-sm font-semibold text-slate-700"
        >
          Food Name (Arabic)
        </label>

        <input
          id={item ? `name-${item.id}` : "new-name"}
          name="name_ar"
          dir="rtl"
          lang="ar"
          defaultValue={item?.name_ar ?? ""}
          placeholder="مثال: أرز"
          className={inputClass}
          minLength={2}
          maxLength={120}
          required
        />
      </div>

      {/* Inventory unit */}
      <div>
        <label className="mb-2 block text-sm font-semibold text-slate-700">
          Inventory Unit
        </label>

        <select
          name="stock_unit"
          value={stockUnit}
          onChange={(e) =>
            changeStockUnit(e.target.value as StockUnit)
          }
          disabled={isEditing}
          className={inputClass}
        >
          <option value="kg">Kilogram (kg)</option>
          <option value="l">Liter (L)</option>
          <option value="pcs">Piece (pcs)</option>
        </select>

        {isEditing && (
          <input
            type="hidden"
            name="stock_unit"
            value={stockUnit}
          />
        )}

        <p className="mt-1 text-xs text-slate-400">
          {isEditing
            ? "Inventory unit is locked after creation."
            : "Choose the unit used to track remaining stock."}
        </p>
      </div>

      {/* Purchase unit */}
      <div>
        <label className="mb-2 block text-sm font-semibold text-slate-700">
          Default Purchase Unit
        </label>

        <select
          name="default_purchase_unit"
          value={purchaseUnit}
          onChange={(e) =>
            changePurchaseUnit(e.target.value)
          }
          className={inputClass}
        >
          {allowedPurchaseUnits(stockUnit).map((unit) => (
            <option key={unit} value={unit}>
              {unitLabels[unit]}
            </option>
          ))}
        </select>
      </div>

      {/* Conversion */}
      <div>
        <label className="mb-2 block text-sm font-semibold text-slate-700">
          Quantity in Inventory Units
        </label>

        <input
          type="number"
          name="default_units_to_stock_unit"
          value={conversion}
          onChange={(e) => setConversion(e.target.value)}
          readOnly={!isPackage}
          step="0.0001"
          min="0.0001"
          required
          className={`${inputClass} ${
            !isPackage ? "bg-slate-50" : ""
          }`}
        />

        <p className="mt-1 text-xs text-slate-500">
          1 {purchaseUnit} ={" "}
          {conversion || "?"}{" "}
          {stockUnit === "l" ? "L" : stockUnit}
        </p>

        {isPackage && (
          <p className="mt-1 text-xs text-amber-700">
            Enter the quantity inside one package.
            Example: 1 bag = 25 kg.
          </p>
        )}
      </div>

      {/* Low stock threshold */}
      <div>
        <label className="mb-2 block text-sm font-semibold text-slate-700">
          Low Stock Alert Threshold
        </label>

        <input
          type="number"
          name="low_stock_threshold"
          defaultValue={item?.low_stock_threshold ?? 0}
          min="0"
          step="0.001"
          className={inputClass}
          required
        />

        <p className="mt-1 text-xs text-slate-500">
          Example: Enter 10 to get an alert when
          stock reaches 10{" "}
          {stockUnit === "l" ? "L" : stockUnit}.
        </p>
      </div>

      <Feedback state={state} />

      <button
        type="submit"
        disabled={pending}
        className="w-full rounded-xl bg-emerald-800 px-4 py-3 text-sm font-semibold text-white transition hover:bg-emerald-900 disabled:opacity-50"
      >
        {pending
          ? "Saving..."
          : isEditing
            ? "Save Changes"
            : "Add Food Item"}
      </button>
    </form>
  );
}

// An existing food item's card.
function FoodItemCard({ item }: { item: FoodItem }) {
  const [editing, setEditing] = useState(false);

  const [statusState, statusAction, statusPending] =
    useActionState(setFoodItemStatus, initialState);

  return (
    <article className="space-y-4 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
      <div className="flex items-start justify-between gap-3">
        <div className="flex min-w-0 items-start gap-3">
          <div className="rounded-xl bg-emerald-50 p-3 text-emerald-700">
            <Apple size={21} />
          </div>

          <div className="min-w-0">
            <h3
              lang="ar"
              dir="rtl"
              className="text-lg font-bold text-slate-900"
            >
              {item.name_ar}
            </h3>

            <p className="mt-1 text-xs text-slate-500">
              Inventory: {item.stock_unit === "l" ? "L" : item.stock_unit}
            </p>

            <p className="mt-1 text-xs text-slate-500">
              Purchase: {item.default_purchase_unit}
            </p>
          </div>
        </div>

        <span
          className={`shrink-0 rounded-full px-3 py-1 text-xs font-semibold ${
            item.is_active
              ? "bg-emerald-50 text-emerald-700"
              : "bg-red-50 text-red-700"
          }`}
        >
          {item.is_active ? "Active" : "Inactive"}
        </span>
      </div>

      <div className="grid grid-cols-2 gap-3 rounded-xl bg-slate-50 p-3">
        <div>
          <p className="text-xs text-slate-500">
            Purchase Conversion
          </p>
          <p className="mt-1 text-sm font-semibold text-slate-800">
            1 {item.default_purchase_unit} ={" "}
            {item.default_units_to_stock_unit}{" "}
            {item.stock_unit === "l" ? "L" : item.stock_unit}
          </p>
        </div>

        <div>
          <p className="text-xs text-slate-500">
            Low Stock Alert
          </p>
          <p className="mt-1 text-sm font-semibold text-slate-800">
            {item.low_stock_threshold}{" "}
            {item.stock_unit === "l" ? "L" : item.stock_unit}
          </p>
        </div>
      </div>

      <button
        type="button"
        onClick={() => setEditing((value) => !value)}
        className="flex w-full items-center justify-center gap-2 rounded-xl border border-slate-200 px-4 py-3 text-sm font-semibold text-slate-700 hover:bg-slate-50"
      >
        {editing ? <X size={17} /> : <Pencil size={17} />}
        {editing ? "Close Editor" : "Edit Item"}
      </button>

      {editing && (
        <FoodItemForm
          key={item.id}
          item={item}
        />
      )}

      <form action={statusAction} className="space-y-2">
        <input
          type="hidden"
          name="itemId"
          value={item.id}
        />

        <input
          type="hidden"
          name="isActive"
          value={item.is_active ? "false" : "true"}
        />

        <button
          type="submit"
          disabled={statusPending}
          className={`flex w-full items-center justify-center gap-2 rounded-xl border px-4 py-3 text-sm font-semibold disabled:opacity-50 ${
            item.is_active
              ? "border-red-200 bg-red-50 text-red-700"
              : "border-emerald-200 bg-emerald-50 text-emerald-700"
          }`}
        >
          {item.is_active ? (
            <CircleOff size={17} />
          ) : (
            <CheckCircle2 size={17} />
          )}

          {statusPending
            ? "Updating..."
            : item.is_active
              ? "Deactivate Item"
              : "Activate Item"}
        </button>

        <Feedback state={statusState} />
      </form>
    </article>
  );
}

export default function FoodItemManager({
  items,
}: {
  items: FoodItem[];
}) {
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState<
    "all" | "active" | "inactive"
  >("all");

  const activeCount = items.filter(
    (item) => item.is_active
  ).length;

  const filtered = items.filter((item) => {
    const matchesName = item.name_ar
      .toLocaleLowerCase()
      .includes(search.trim().toLocaleLowerCase());

    const matchesStatus =
      filter === "all" ||
      (filter === "active" && item.is_active) ||
      (filter === "inactive" && !item.is_active);

    return matchesName && matchesStatus;
  });

  return (
    <div className="space-y-6">
      <div>
        <p className="text-sm font-semibold text-emerald-700">
          Inventory Setup
        </p>

        <h1 className="mt-1 text-2xl font-bold text-slate-900 sm:text-3xl">
          Food Items
        </h1>

        <p className="mt-2 text-sm text-slate-500">
          Manage Arabic food names, units, and stock alerts.
        </p>
      </div>

      {/* Statistics */}
      <div className="grid grid-cols-3 gap-3">
        {[
          ["Total Items", items.length],
          ["Active", activeCount],
          ["Inactive", items.length - activeCount],
        ].map(([label, count]) => (
          <div
            key={label}
            className="rounded-2xl border border-slate-200 bg-white p-3 sm:p-5"
          >
            <p className="text-2xl font-bold text-slate-900">
              {count}
            </p>
            <p className="mt-1 text-xs text-slate-500">
              {label}
            </p>
          </div>
        ))}
      </div>

      <div className="grid items-start gap-6 xl:grid-cols-[350px_minmax(0,1fr)]">
        <FoodItemForm />

        <section className="min-w-0 space-y-4">
          <h2 className="text-lg font-bold text-slate-900">
            Registered Items ({filtered.length})
          </h2>

          <div className="relative">
            <Search
              size={19}
              className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400"
            />

            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search Arabic food names..."
              aria-label="Search food items"
              className={`${inputClass} pl-12`}
            />
          </div>

          <div className="grid grid-cols-3 gap-2">
            {(
              [
                ["all", "All"],
                ["active", "Active"],
                ["inactive", "Inactive"],
              ] as const
            ).map(([value, label]) => (
              <button
                key={value}
                type="button"
                onClick={() => setFilter(value)}
                aria-pressed={filter === value}
                className={`rounded-xl px-3 py-2 text-sm font-semibold ${
                  filter === value
                    ? "bg-emerald-800 text-white"
                    : "border border-slate-200 bg-white text-slate-600"
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          {filtered.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-8 text-center">
              <Apple
                size={32}
                className="mx-auto text-slate-300"
              />
              <p className="mt-3 font-semibold text-slate-700">
                No food items found
              </p>
              <p className="mt-2 text-sm text-slate-500">
                Add your first item or change the filter.
              </p>
            </div>
          ) : (
            <div className="space-y-4">
              {filtered.map((item) => (
                <FoodItemCard key={item.id} item={item} />
              ))}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
