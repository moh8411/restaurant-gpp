"use client";

import { useMemo, useState, useTransition, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import {
  AlertTriangle,
  ArrowDownCircle,
  ArrowUpCircle,
  Box,
  Boxes,
  ChevronLeft,
  ChevronRight,
  ClipboardList,
  Filter,
  Package,
  PackageX,
  Plus,
  Search,
  SlidersHorizontal,
  X,
} from "lucide-react";

export type InventoryItem = {
  id: string;
  name: string;
  unit: string;
  purchased: number;
  consumed: number;
  adjusted: number;
  remaining: number;
  threshold: number | null;
  active: boolean;
};

export type SaveStockAdjustment = (
  formData: FormData,
) => Promise<{ ok: boolean; error?: string }>;

type Props = {
  items: InventoryItem[];
  isAdmin: boolean;
  // Supply your existing secure Super Admin server action when integrating.
  // Without it, the preview never attempts to change stock.
  saveAdjustment?: SaveStockAdjustment;
};

type StockFilter = "all" | "instock" | "low" | "out";

type AdjustmentType = "add" | "remove";

const PAGE_SIZE = 8;

const formatQuantity = (value: number) =>
  new Intl.NumberFormat("en-US", { maximumFractionDigits: 3 }).format(value);

function statusOf(item: InventoryItem) {
  if (item.remaining <= 0) return "out" as const;
  if (item.threshold !== null && item.remaining <= item.threshold) {
    return "low" as const;
  }
  return "instock" as const;
}

function StatusBadge({ item }: { item: InventoryItem }) {
  const status = statusOf(item);
  if (status === "out") {
    return (
      <span className="inline-flex rounded-full bg-red-50 px-2.5 py-1 text-xs font-bold text-red-700">
        Out of Stock
      </span>
    );
  }
  if (status === "low") {
    return (
      <span className="inline-flex rounded-full bg-amber-50 px-2.5 py-1 text-xs font-bold text-amber-700">
        Low Stock
      </span>
    );
  }
  return (
    <span className="inline-flex rounded-full bg-emerald-50 px-2.5 py-1 text-xs font-bold text-emerald-700">
      In Stock
    </span>
  );
}

function StatCard({
  label,
  value,
  icon: Icon,
  accent,
}: {
  label: string;
  value: number;
  icon: typeof Package;
  accent: string;
}) {
  return (
    <div className="flex items-center gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5">
      <span className={`flex size-12 shrink-0 items-center justify-center rounded-2xl ${accent}`}>
        <Icon size={24} />
      </span>
      <div className="min-w-0">
        <p className="text-xs font-medium text-slate-500 sm:text-sm">{label}</p>
        <p className="text-2xl font-extrabold tabular-nums text-slate-950">{value}</p>
      </div>
    </div>
  );
}

export default function InventoryUI({ items, isAdmin, saveAdjustment }: Props) {
  const router = useRouter();
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<StockFilter>("all");
  const [page, setPage] = useState(1);
  const [mobileTab, setMobileTab] = useState<"inventory" | "adjust">("inventory");
  const [selectedItemId, setSelectedItemId] = useState("");
  const [adjustmentType, setAdjustmentType] = useState<AdjustmentType>("add");
  const [quantity, setQuantity] = useState("");
  const [reason, setReason] = useState("");
  const [feedback, setFeedback] = useState("");
  const [pending, startTransition] = useTransition();

  const active = items.filter((item) => item.active);
  const out = active.filter((item) => statusOf(item) === "out").length;
  const low = active.filter((item) => statusOf(item) === "low").length;

  const filtered = useMemo(() => {
    const term = query.toLocaleLowerCase().trim();
    return items.filter((item) => {
      if (filter !== "all" && statusOf(item) !== filter) return false;
      return !term || item.name.toLocaleLowerCase().includes(term);
    });
  }, [items, query, filter]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const currentPage = Math.min(page, totalPages);
  const visible = filtered.slice(
    (currentPage - 1) * PAGE_SIZE,
    currentPage * PAGE_SIZE,
  );
  const selectedItem = items.find((item) => item.id === selectedItemId);

  function selectFilter(next: StockFilter) {
    setFilter(next);
    setPage(1);
  }

  function submitAdjustment(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!isAdmin || !saveAdjustment) return;
    const number = Number(quantity);
    if (!selectedItemId || !Number.isFinite(number) || number <= 0) {
      setFeedback("Choose a food item and enter a positive quantity.");
      return;
    }
    if (reason.trim().length < 3) {
      setFeedback("Enter an adjustment reason (at least 3 characters).");
      return;
    }
    const formData = new FormData();
    formData.set("food_item_id", selectedItemId);
    formData.set("adjustment_type", adjustmentType);
    formData.set("quantity", quantity);
    formData.set("reason", reason.trim());
    setFeedback("");
    startTransition(async () => {
      try {
        const result = await saveAdjustment(formData);
        if (!result.ok) {
          setFeedback(result.error || "Could not save the adjustment.");
          return;
        }
        setFeedback("Stock adjustment saved successfully.");
        setQuantity("");
        setReason("");
        router.refresh();
      } catch {
        setFeedback("Could not save the adjustment. Try again.");
      }
    });
  }

  return (
    <div className="space-y-6 pb-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-sm font-bold text-emerald-700">Restaurant Operations</p>
          <h1 className="mt-1 text-2xl font-extrabold tracking-tight text-slate-950 sm:text-3xl">
            Inventory Management
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            Track purchased, consumed, and remaining food quantities.
          </p>
        </div>
        <Link
          href="/dashboard/purchases"
          className="hidden items-center gap-2 rounded-xl bg-emerald-800 px-4 py-3 text-sm font-semibold text-white hover:bg-emerald-900 sm:inline-flex"
        >
          <Plus size={18} /> New Purchase
        </Link>
      </div>

      <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
        <StatCard label="Total Items" value={items.length} icon={Package} accent="bg-emerald-50 text-emerald-700" />
        <StatCard label="Active Items" value={active.length} icon={Boxes} accent="bg-sky-50 text-sky-700" />
        <StatCard label="Low Stock" value={low} icon={AlertTriangle} accent="bg-amber-50 text-amber-700" />
        <StatCard label="Out of Stock" value={out} icon={PackageX} accent="bg-red-50 text-red-700" />
      </div>

      {isAdmin && (
        <div className="grid grid-cols-2 gap-2 lg:hidden">
          <button
            type="button"
            onClick={() => setMobileTab("inventory")}
            className={`inline-flex items-center justify-center gap-2 rounded-xl px-3 py-3 text-sm font-bold ${
              mobileTab === "inventory"
                ? "bg-emerald-800 text-white"
                : "border border-slate-200 bg-white text-slate-700"
            }`}
          >
            <Package size={18} /> Inventory
          </button>
          <button
            type="button"
            onClick={() => setMobileTab("adjust")}
            className={`inline-flex items-center justify-center gap-2 rounded-xl px-3 py-3 text-sm font-bold ${
              mobileTab === "adjust"
                ? "bg-emerald-800 text-white"
                : "border border-slate-200 bg-white text-slate-700"
            }`}
          >
            <SlidersHorizontal size={18} /> Adjustment
          </button>
        </div>
      )}

      <div className={`grid items-start gap-4 ${isAdmin ? "lg:grid-cols-[minmax(0,1fr)_320px]" : ""}`}>
        <section
          className={`min-w-0 rounded-2xl border border-slate-200 bg-white p-3 shadow-sm sm:p-5 ${
            isAdmin && mobileTab === "adjust" ? "hidden lg:block" : ""
          }`}
        >
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <Package className="text-emerald-800" size={23} />
              <h2 className="text-lg font-bold text-slate-900">Food Inventory</h2>
            </div>
            <span className="text-xs font-medium text-slate-500">
              {filtered.length} item{filtered.length === 1 ? "" : "s"}
            </span>
          </div>

          <div className="mt-4 grid gap-2 sm:grid-cols-[minmax(0,1fr)_170px]">
            <label className="relative block">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" size={18} />
              <span className="sr-only">Search food items</span>
              <input
                type="search"
                value={query}
                onChange={(event) => {
                  setQuery(event.target.value);
                  setPage(1);
                }}
                placeholder="Search food item..."
                className="w-full rounded-xl border border-slate-200 bg-white py-3 pl-10 pr-4 text-sm outline-none focus:border-emerald-600"
              />
            </label>
            <label className="relative block">
              <Filter className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-500" size={17} />
              <span className="sr-only">Filter stock status</span>
              <select
                value={filter}
                onChange={(event) => selectFilter(event.target.value as StockFilter)}
                className="w-full appearance-none rounded-xl border border-slate-200 bg-white py-3 pl-10 pr-4 text-sm outline-none focus:border-emerald-600"
              >
                <option value="all">All Items</option>
                <option value="instock">In Stock</option>
                <option value="low">Low Stock</option>
                <option value="out">Out of Stock</option>
              </select>
            </label>
          </div>

          {/* Desktop table */}
          <div className="mt-4 hidden overflow-x-auto md:block">
            <table className="w-full min-w-[670px] border-separate border-spacing-0 text-left text-sm">
              <thead>
                <tr className="bg-slate-100 text-xs font-semibold text-slate-600">
                  <th className="rounded-l-lg px-3 py-3">Food Item</th>
                  <th className="px-2 py-3">Unit</th>
                  <th className="px-2 py-3 text-right">Purchased</th>
                  <th className="px-2 py-3 text-right">Consumed</th>
                  <th className="px-2 py-3 text-right">Adjusted</th>
                  <th className="px-2 py-3 text-right">Remaining</th>
                  <th className="rounded-r-lg px-3 py-3 text-right">Status</th>
                </tr>
              </thead>
              <tbody>
                {visible.map((item) => (
                  <tr key={item.id} className="border-b border-slate-100 text-slate-800">
                    <td className="border-b border-slate-100 px-3 py-3 font-semibold">{item.name}</td>
                    <td className="border-b border-slate-100 px-2 py-3">{item.unit}</td>
                    <td className="border-b border-slate-100 px-2 py-3 text-right tabular-nums">{formatQuantity(item.purchased)}</td>
                    <td className="border-b border-slate-100 px-2 py-3 text-right tabular-nums">{formatQuantity(item.consumed)}</td>
                    <td className="border-b border-slate-100 px-2 py-3 text-right tabular-nums">{formatQuantity(item.adjusted)}</td>
                    <td className="border-b border-slate-100 px-2 py-3 text-right font-bold tabular-nums">{formatQuantity(item.remaining)}</td>
                    <td className="border-b border-slate-100 px-3 py-3 text-right"><StatusBadge item={item} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Mobile inventory cards */}
          <div className="mt-4 space-y-2 md:hidden">
            {visible.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  if (!isAdmin) return;
                  setSelectedItemId(item.id);
                  setMobileTab("adjust");
                }}
                className="flex w-full items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white p-3 text-left"
              >
                <span className="flex min-w-0 items-center gap-3">
                  <span className="rounded-xl bg-emerald-50 p-2.5 text-emerald-700"><Box size={20} /></span>
                  <span className="min-w-0">
                    <span className="block truncate font-semibold text-slate-900">{item.name}</span>
                    <span className="block text-xs text-slate-500">
                      {formatQuantity(item.remaining)} {item.unit} remaining
                    </span>
                  </span>
                </span>
                <span className="flex shrink-0 items-center gap-1">
                  <StatusBadge item={item} />
                  {isAdmin && <ChevronRight size={16} className="text-slate-400" />}
                </span>
              </button>
            ))}
          </div>

          {visible.length === 0 && (
            <div className="py-12 text-center text-sm text-slate-500">
              No inventory items match your search.
              <button
                type="button"
                onClick={() => { setQuery(""); selectFilter("all"); }}
                className="ml-2 font-bold text-emerald-700 underline"
              >
                Clear filters
              </button>
            </div>
          )}

          {filtered.length > PAGE_SIZE && (
            <div className="mt-5 flex items-center justify-between gap-3 border-t border-slate-100 pt-4">
              <span className="text-xs text-slate-500">
                Showing {(currentPage - 1) * PAGE_SIZE + 1}–{Math.min(currentPage * PAGE_SIZE, filtered.length)} of {filtered.length}
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={currentPage === 1}
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                  aria-label="Previous inventory page"
                  className="rounded-lg border border-slate-200 p-2 disabled:opacity-30"
                ><ChevronLeft size={18} /></button>
                <span className="text-sm font-semibold tabular-nums">{currentPage} / {totalPages}</span>
                <button
                  type="button"
                  disabled={currentPage === totalPages}
                  onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                  aria-label="Next inventory page"
                  className="rounded-lg border border-slate-200 p-2 disabled:opacity-30"
                ><ChevronRight size={18} /></button>
              </div>
            </div>
          )}
        </section>

        {isAdmin && (
          <section
            className={`rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5 ${
              mobileTab === "inventory" ? "hidden lg:block" : ""
            }`}
          >
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <span className="rounded-xl bg-emerald-50 p-2.5 text-emerald-700">
                  <SlidersHorizontal size={22} />
                </span>
                <div>
                  <h2 className="font-bold text-slate-950">Stock Adjustment</h2>
                  <p className="text-xs text-slate-500">Super Admin only</p>
                </div>
              </div>
              <button
                type="button"
                aria-label="Show inventory list"
                onClick={() => setMobileTab("inventory")}
                className="rounded-lg p-2 text-slate-500 lg:hidden"
              ><X size={19} /></button>
            </div>

            <form className="mt-5 space-y-4" onSubmit={submitAdjustment}>
              <label className="block text-sm font-semibold text-slate-800">
                Food Item
                <select
                  name="food_item_id"
                  required
                  value={selectedItemId}
                  onChange={(event) => setSelectedItemId(event.target.value)}
                  className="mt-2 w-full rounded-xl border border-slate-200 bg-white px-3 py-3 text-sm font-normal outline-none focus:border-emerald-600"
                >
                  <option value="">Select food item</option>
                  {items.filter((item) => item.active).map((item) => (
                    <option key={item.id} value={item.id}>{item.name}</option>
                  ))}
                </select>
              </label>
              {selectedItem && (
                <p className="-mt-2 text-xs text-slate-500">
                  Current stock: {formatQuantity(selectedItem.remaining)} {selectedItem.unit}
                </p>
              )}
              <div>
                <p className="text-sm font-semibold text-slate-800">Adjustment Type</p>
                <div className="mt-2 grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setAdjustmentType("add")}
                    className={`inline-flex items-center justify-center gap-1.5 rounded-xl border px-2 py-3 text-sm font-semibold ${
                      adjustmentType === "add" ? "border-emerald-600 bg-emerald-50 text-emerald-800" : "border-slate-200 text-slate-700"
                    }`}
                  ><ArrowUpCircle size={17} /> Add Stock</button>
                  <button
                    type="button"
                    onClick={() => setAdjustmentType("remove")}
                    className={`inline-flex items-center justify-center gap-1.5 rounded-xl border px-2 py-3 text-sm font-semibold ${
                      adjustmentType === "remove" ? "border-emerald-600 bg-emerald-50 text-emerald-800" : "border-slate-200 text-slate-700"
                    }`}
                  ><ArrowDownCircle size={17} /> Remove</button>
                </div>
              </div>
              <label className="block text-sm font-semibold text-slate-800">
                Quantity {selectedItem && `(${selectedItem.unit})`}
                <input
                  type="number"
                  name="quantity"
                  min="0.001"
                  step="any"
                  required
                  value={quantity}
                  onChange={(event) => setQuantity(event.target.value)}
                  placeholder="Enter quantity"
                  className="mt-2 w-full rounded-xl border border-slate-200 px-3 py-3 text-sm font-normal outline-none focus:border-emerald-600"
                />
              </label>
              <label className="block text-sm font-semibold text-slate-800">
                Reason
                <textarea
                  name="reason"
                  required
                  minLength={3}
                  rows={3}
                  value={reason}
                  onChange={(event) => setReason(event.target.value)}
                  placeholder="Physical stock count correction..."
                  className="mt-2 w-full resize-y rounded-xl border border-slate-200 px-3 py-3 text-sm font-normal outline-none focus:border-emerald-600"
                />
              </label>
              {saveAdjustment ? (
                <button
                  type="submit"
                  disabled={pending}
                  className="flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-800 px-4 py-3 text-sm font-bold text-white hover:bg-emerald-900 disabled:opacity-50"
                >
                  <ClipboardList size={18} /> {pending ? "Saving..." : "Save Adjustment"}
                </button>
              ) : (
                <div className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900">
                  <p className="font-semibold">Preview mode: saving is disabled</p>
                  <p className="mt-1 text-xs">Your current Inventory page still handles real adjustments.</p>
                  <Link className="mt-2 inline-block font-bold underline" href="/dashboard/inventory">
                    Open existing stock adjustment form
                  </Link>
                </div>
              )}
              {feedback && (
                <p role="status" className="text-sm text-slate-700">{feedback}</p>
              )}
            </form>
          </section>
        )}
      </div>

      <Link
        href="/dashboard/purchases"
        className="flex items-center justify-center gap-2 rounded-xl bg-emerald-800 px-4 py-3 text-sm font-bold text-white sm:hidden"
      >
        <Plus size={18} /> New Purchase
      </Link>
    </div>
  );
}
