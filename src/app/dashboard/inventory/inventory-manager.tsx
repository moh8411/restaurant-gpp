
"use client";

import {
  useActionState,
  useEffect,
  useState,
} from "react";

import Link from "next/link";

import {
  AlertTriangle,
  ArrowDownCircle,
  ArrowUpCircle,
  Boxes,
  CheckCircle2,
  Package,
  PackageX,
  Search,
  SlidersHorizontal,
} from "lucide-react";

import {
  createInventoryAdjustment,
  type AdjustmentState,
} from "./actions";

export type InventoryItem = {
  food_item_id: string;
  name_ar: string;
  stock_unit: string;
  low_stock_threshold: number;
  is_active: boolean;
  purchased: number;
  consumed: number;
  adjusted: number;
  remaining: number;
  is_low_stock: boolean;
};

export type InventoryAdjustment = {
  id: string;
  food_item_id: string;
  quantity_change: number;
  reason: string;
  created_at: string;
};

type Props = {
  items: InventoryItem[];
  adjustments: InventoryAdjustment[];
  isAdmin: boolean;
};

const initialState: AdjustmentState = {
  success: false,
  message: "",
};

const inputClass =
  "w-full min-w-0 rounded-xl border border-slate-200 " +
  "bg-white px-3 py-3 text-sm text-slate-900 " +
  "outline-none focus:border-emerald-600 " +
  "focus:ring-2 focus:ring-emerald-100";

function formatQuantity(value: number) {
  return new Intl.NumberFormat("en-US", {
    maximumFractionDigits: 4,
  }).format(Number(value));
}

function displayUnit(unit: string) {
  return unit === "l" ? "L" : unit;
}

function stockStatus(item: InventoryItem) {
  if (!item.is_active) {
    return {
      label: "Inactive",
      color: "bg-slate-100 text-slate-600",
    };
  }

  if (Number(item.remaining) <= 0) {
    return {
      label: "Out of Stock",
      color: "bg-red-50 text-red-700",
    };
  }

  if (item.is_low_stock) {
    return {
      label: "Low Stock",
      color: "bg-amber-50 text-amber-800",
    };
  }

  return {
    label: "In Stock",
    color: "bg-emerald-50 text-emerald-700",
  };
}

// =====================================
// INVENTORY ITEM CARD
// =====================================
function InventoryCard({
  item,
}: {
  item: InventoryItem;
}) {
  const status = stockStatus(item);
  const unit = displayUnit(item.stock_unit);

  const remaining = Number(item.remaining);
  const purchased = Number(item.purchased);
  const consumed = Number(item.consumed);
  const adjusted = Number(item.adjusted);

  return (
    <article className="space-y-4 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5">
      <div className="flex items-start justify-between gap-3">
        <div className="flex min-w-0 items-center gap-3">
          <div className="rounded-xl bg-emerald-50 p-3 text-emerald-700">
            <Package size={23} />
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
              Inventory unit: {unit}
            </p>
          </div>
        </div>

        <span
          className={`shrink-0 rounded-full px-3 py-1 text-xs font-semibold ${status.color}`}
        >
          {status.label}
        </span>
      </div>

      {/* Remaining quantity */}
      <div className="rounded-xl bg-slate-50 p-4">
        <p className="text-xs font-medium text-slate-500">
          Remaining Stock
        </p>

        <p className="mt-2 text-3xl font-bold text-slate-900">
          {formatQuantity(remaining)}
          <span className="ml-2 text-base font-medium text-slate-500">
            {unit}
          </span>
        </p>

        <p className="mt-2 text-xs text-slate-500">
          Low stock threshold:{" "}
          {formatQuantity(Number(item.low_stock_threshold))}{" "}
          {unit}
        </p>
      </div>

      {/* Stock breakdown */}
      <div className="grid grid-cols-3 gap-2">
        <div className="rounded-xl border border-slate-100 p-3">
          <p className="text-[11px] text-slate-500">
            Purchased
          </p>
          <p className="mt-2 text-sm font-bold text-emerald-800">
            +{formatQuantity(purchased)}
          </p>
          <p className="text-[11px] text-slate-400">
            {unit}
          </p>
        </div>

        <div className="rounded-xl border border-slate-100 p-3">
          <p className="text-[11px] text-slate-500">
            Consumed
          </p>
          <p className="mt-2 text-sm font-bold text-amber-700">
            -{formatQuantity(consumed)}
          </p>
          <p className="text-[11px] text-slate-400">
            {unit}
          </p>
        </div>

        <div className="rounded-xl border border-slate-100 p-3">
          <p className="text-[11px] text-slate-500">
            Adjusted
          </p>
          <p className="mt-2 text-sm font-bold text-slate-800">
            {adjusted > 0 ? "+" : ""}
            {formatQuantity(adjusted)}
          </p>
          <p className="text-[11px] text-slate-400">
            {unit}
          </p>
        </div>
      </div>

      {/* Stock warning */}
      {item.is_active && remaining <= 0 && (
        <div className="flex items-start gap-2 rounded-xl bg-red-50 p-3 text-sm text-red-700">
          <PackageX size={18} className="shrink-0" />
          This item is out of stock.
        </div>
      )}

      {item.is_active &&
        remaining > 0 &&
        item.is_low_stock && (
          <div className="flex items-start gap-2 rounded-xl bg-amber-50 p-3 text-sm text-amber-800">
            <AlertTriangle
              size={18}
              className="shrink-0"
            />
            Stock has reached the configured alert level.
          </div>
        )}
    </article>
  );
}

// =====================================
// SUPER ADMIN STOCK CORRECTION FORM
// =====================================
function AdjustmentForm({
  items,
}: {
  items: InventoryItem[];
}) {
  const [state, action, pending] = useActionState(
    createInventoryAdjustment,
    initialState
  );

  const [foodId, setFoodId] = useState(
    items[0]?.food_item_id ?? ""
  );

  const [operation, setOperation] = useState<
    "add" | "remove"
  >("add");

  const [quantity, setQuantity] = useState("");
  const [reason, setReason] = useState("");

  const chosen = items.find(
    (item) => item.food_item_id === foodId
  );

  // Clear entered values after successful saving.
 
useEffect(() => {
  if (!state.success) return;

  const frame = window.requestAnimationFrame(() => {
    setQuantity("");
    setReason("");
  });

  return () => {
    window.cancelAnimationFrame(frame);
  };
}, [state]);


  return (
    <form
      action={action}
      className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"
    >
      <div className="flex items-center gap-3">
        <div className="rounded-xl bg-emerald-50 p-3 text-emerald-700">
          <SlidersHorizontal size={22} />
        </div>

        <div>
          <h2 className="font-bold text-slate-900">
            Stock Adjustment
          </h2>
          <p className="text-xs text-slate-500">
            Super Admin only
          </p>
        </div>
      </div>

      {/* Food selection */}
      <div>
        <label className="mb-2 block text-sm font-semibold text-slate-700">
          Food Item
        </label>

        <select
          name="food_item_id"
          value={foodId}
          onChange={(e) => setFoodId(e.target.value)}
          className={inputClass}
          required
        >
          {items.map((item) => (
            <option
              key={item.food_item_id}
              value={item.food_item_id}
            >
              {item.name_ar}
            </option>
          ))}
        </select>

        {chosen && (
          <p className="mt-2 text-xs text-slate-500">
            Current stock:{" "}
            {formatQuantity(Number(chosen.remaining))}{" "}
            {displayUnit(chosen.stock_unit)}
          </p>
        )}
      </div>

      {/* Adjustment type */}
      <div>
        <label className="mb-2 block text-sm font-semibold text-slate-700">
          Adjustment Type
        </label>

        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={() => setOperation("add")}
            className={`flex items-center justify-center gap-2 rounded-xl border px-3 py-3 text-sm font-semibold ${
              operation === "add"
                ? "border-emerald-700 bg-emerald-50 text-emerald-800"
                : "border-slate-200 text-slate-600"
            }`}
          >
            <ArrowUpCircle size={18} />
            Add Stock
          </button>

          <button
            type="button"
            onClick={() => setOperation("remove")}
            className={`flex items-center justify-center gap-2 rounded-xl border px-3 py-3 text-sm font-semibold ${
              operation === "remove"
                ? "border-red-600 bg-red-50 text-red-700"
                : "border-slate-200 text-slate-600"
            }`}
          >
            <ArrowDownCircle size={18} />
            Remove Stock
          </button>
        </div>
      </div>

      {/* Quantity */}
      <div>
        <label className="mb-2 block text-sm font-semibold text-slate-700">
          Quantity ({chosen ? displayUnit(chosen.stock_unit) : ""})
        </label>

        <input
          type="number"
          inputMode="decimal"
          value={quantity}
          onChange={(e) => setQuantity(e.target.value)}
          min="0.001"
          max="1000000"
          step="0.001"
          placeholder="Enter quantity"
          required
          className={inputClass}
        />

        <input
          type="hidden"
          name="quantity_change"
          value={
            quantity === ""
              ? ""
              : operation === "add"
                ? quantity
                : `-${quantity}`
          }
        />
      </div>

      {/* Reason */}
      <div>
        <label className="mb-2 block text-sm font-semibold text-slate-700">
          Reason
        </label>

        <textarea
          name="reason"
          value={reason}
          onChange={(e) => setReason(e.target.value)}
          rows={3}
          minLength={5}
          maxLength={300}
          placeholder="Example: Physical stock count correction"
          required
          className={inputClass}
        />
      </div>

      {operation === "remove" && (
        <p className="rounded-xl bg-amber-50 p-3 text-xs text-amber-800">
          Removing stock cannot reduce the balance below zero.
          Check the quantity before saving.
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
        disabled={pending || items.length === 0}
        className="w-full rounded-xl bg-emerald-800 px-4 py-3 font-semibold text-white hover:bg-emerald-900 disabled:opacity-50"
      >
        {pending ? "Saving..." : "Save Adjustment"}
      </button>
    </form>
  );
}

// =====================================
// RECENT ADJUSTMENT HISTORY
// =====================================
function AdjustmentHistory({
  adjustments,
  items,
}: {
  adjustments: InventoryAdjustment[];
  items: InventoryItem[];
}) {
  const foodMap = new Map(
    items.map((item) => [
      item.food_item_id,
      item,
    ])
  );

  return (
    <section className="space-y-3">
      <h2 className="text-lg font-bold text-slate-900">
        Recent Stock Adjustments
      </h2>

      {adjustments.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-5 text-sm text-slate-500">
          No stock adjustments have been recorded.
        </div>
      ) : (
        adjustments.map((adjustment) => {
          const food = foodMap.get(
            adjustment.food_item_id
          );

          const quantity = Number(
            adjustment.quantity_change
          );

          return (
            <div
              key={adjustment.id}
              className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm"
            >
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <p
                    lang="ar"
                    dir="rtl"
                    className="font-bold text-slate-900"
                  >
                    {food?.name_ar ?? "Unknown Item"}
                  </p>

                  <p className="mt-1 text-xs text-slate-500">
                    {new Date(
                      adjustment.created_at
                    ).toLocaleString("en-GB", {
                      timeZone: "Asia/Baghdad",
                      dateStyle: "medium",
                      timeStyle: "short",
                    })}
                  </p>
                </div>

                <span
                  className={`shrink-0 font-bold ${
                    quantity >= 0
                      ? "text-emerald-700"
                      : "text-red-700"
                  }`}
                >
                  {quantity > 0 ? "+" : ""}
                  {formatQuantity(quantity)}{" "}
                  {food
                    ? displayUnit(food.stock_unit)
                    : ""}
                </span>
              </div>

              <p className="mt-3 text-sm text-slate-600">
                {adjustment.reason}
              </p>
            </div>
          );
        })
      )}
    </section>
  );
}

// =====================================
// MAIN INVENTORY MANAGER
// =====================================
export default function InventoryManager({
  items,
  adjustments,
  isAdmin,
}: Props) {
  const [search, setSearch] = useState("");

  const [filter, setFilter] = useState<
    "all" | "low" | "out" | "inactive"
  >("all");

  const activeItems = items.filter(
    (item) => item.is_active
  );

  const outCount = activeItems.filter(
    (item) => Number(item.remaining) <= 0
  ).length;

  const lowCount = activeItems.filter(
    (item) =>
      Number(item.remaining) > 0 &&
      item.is_low_stock
  ).length;

  const filtered = items.filter((item) => {
    const matchesSearch = item.name_ar
      .toLocaleLowerCase()
      .includes(search.trim().toLocaleLowerCase());

    let matchesFilter = true;

    if (filter === "low") {
      matchesFilter =
        item.is_active &&
        Number(item.remaining) > 0 &&
        item.is_low_stock;
    }

    if (filter === "out") {
      matchesFilter =
        item.is_active &&
        Number(item.remaining) <= 0;
    }

    if (filter === "inactive") {
      matchesFilter = !item.is_active;
    }

    return matchesSearch && matchesFilter;
  });

  return (
    <div className="space-y-6">
      {/* Page header */}
      <div>
        <p className="text-sm font-semibold text-emerald-700">
          Restaurant Operations
        </p>

        <h1 className="mt-1 text-2xl font-bold text-slate-900 sm:text-3xl">
          Inventory Management
        </h1>

        <p className="mt-2 text-sm text-slate-500">
          Track purchased, consumed, and remaining food quantities.
        </p>
      </div>

      {/* Inventory statistics */}
      <div className="grid grid-cols-3 gap-3">
        <div className="rounded-2xl border border-slate-200 bg-white p-3 sm:p-5">
          <Boxes size={20} className="text-emerald-700" />
          <p className="mt-3 text-2xl font-bold text-slate-900">
            {activeItems.length}
          </p>
          <p className="text-xs text-slate-500">
            Active Items
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-3 sm:p-5">
          <AlertTriangle
            size={20}
            className="text-amber-600"
          />
          <p className="mt-3 text-2xl font-bold text-slate-900">
            {lowCount}
          </p>
          <p className="text-xs text-slate-500">
            Low Stock
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-3 sm:p-5">
          <PackageX size={20} className="text-red-600" />
          <p className="mt-3 text-2xl font-bold text-slate-900">
            {outCount}
          </p>
          <p className="text-xs text-slate-500">
            Out of Stock
          </p>
        </div>
      </div>

      {/* Main content */}
      <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,1fr)_340px]">
        <section className="min-w-0 space-y-4">
          <div className="flex items-center justify-between gap-3">
            <h2 className="text-lg font-bold text-slate-900">
              Food Inventory
            </h2>

            <Link
              href="/dashboard/purchases"
              className="text-sm font-semibold text-emerald-700 hover:underline"
            >
              New Purchase
            </Link>
          </div>

          {/* Search */}
          <div className="relative">
            <Search
              size={19}
              className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400"
            />

            <input
              type="search"
              value={search}
              onChange={(e) =>
                setSearch(e.target.value)
              }
              placeholder="Search Arabic food names..."
              aria-label="Search inventory"
              className={`${inputClass} pl-12`}
            />
          </div>

          {/* Stock filters */}
          <div className="grid grid-cols-4 gap-2">
            {(
              [
                ["all", "All"],
                ["low", "Low"],
                ["out", "Out"],
                ["inactive", "Inactive"],
              ] as const
            ).map(([value, label]) => (
              <button
                key={value}
                type="button"
                onClick={() => setFilter(value)}
                aria-pressed={filter === value}
                className={`rounded-xl px-2 py-2.5 text-xs font-semibold sm:text-sm ${
                  filter === value
                    ? "bg-emerald-800 text-white"
                    : "border border-slate-200 bg-white text-slate-600"
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          {/* Food cards */}
          {filtered.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-8 text-center">
              <CheckCircle2
                size={32}
                className="mx-auto text-slate-300"
              />

              <p className="mt-3 font-semibold text-slate-700">
                No matching inventory items
              </p>

              <p className="mt-2 text-sm text-slate-500">
                Change the filters or register food items.
              </p>
            </div>
          ) : (
            <div className="grid gap-4 lg:grid-cols-2">
              {filtered.map((item) => (
                <InventoryCard
                  key={item.food_item_id}
                  item={item}
                />
              ))}
            </div>
          )}
        </section>

        {/* Super Admin tools */}
        {isAdmin && (
          <aside className="space-y-5">
            <AdjustmentForm items={items} />

            <AdjustmentHistory
              adjustments={adjustments}
              items={items}
            />
          </aside>
        )}
      </div>
    </div>
  );
}
