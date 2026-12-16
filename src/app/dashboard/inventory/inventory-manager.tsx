"use client";

import { useActionState, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { ArrowDownUp, Minus, Plus, Search } from "lucide-react";
import { ActionFeedback } from "@/components/action-feedback";
import { StockPlan } from "../insights/panels";
import type { Plan } from "../insights/model";
import { PageHeading } from "@/components/page-heading";
import { displayUnit } from "@/lib/format-numbers";
import { createInventoryAdjustment, type AdjustmentState } from "./actions";
import {
  formatQuantity,
  InventoryDialog,
  InventoryLedger,
  ItemName,
  signedQuantity,
  stockLabels,
  StockTotals,
  type StockStatus,
} from "./inventory-ledger";
import styles from "./inventory.module.css";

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

const initialState: AdjustmentState = { success: false, message: "" };
type Filter = StockStatus | "all" | "attention";
type Sort = "name" | "balance" | "attention";
const filters = ["all", "available", "low", "out", "inactive"] as const;
const attention: Record<StockStatus, number> = { out: 0, low: 1, available: 2, inactive: 3 };
const collator = new Intl.Collator("ar", { numeric: true });
const movementDate = new Intl.DateTimeFormat("en-GB", {
  dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Baghdad",
});

function stockStatus(item: InventoryItem): StockStatus {
  if (!item.is_active) return "inactive";
  if (item.remaining <= 0) return "out";
  return item.is_low_stock ? "low" : "available";
}

export default function InventoryManager({ plan, items, adjustments, isAdmin, initialFilter, initialItemId }: {
  plan: Plan | null;
  items: InventoryItem[];
  adjustments: InventoryAdjustment[];
  isAdmin: boolean;
  initialFilter: "all" | "attention";
  initialItemId?: string;
}) {
  const [search, setSearch] = useState("");
  const [filterOverride, setFilter] = useState<Filter>();
  const [sort, setSort] = useState<Sort>(initialFilter === "attention" ? "attention" : "name");
  const [showMovements, setShowMovements] = useState(false);
  const [adjustmentItem, setAdjustmentItem] = useState<string | null>(null);
  const adjustButton = useRef<HTMLButtonElement>(null);
  const filter = filterOverride ?? initialFilter;
  const linkedItemId = filterOverride === undefined ? initialItemId : undefined;

  const { rows, counts, foodById } = useMemo(() => {
    const counts = { available: 0, low: 0, out: 0, inactive: 0 };
    const foodById = new Map<string, InventoryItem>();
    const rows = items.map((item) => {
      const status = stockStatus(item);
      counts[status]++;
      foodById.set(item.food_item_id, item);
      return { item, status, name: item.name_ar.toLocaleLowerCase() };
    });
    return { rows, counts, foodById };
  }, [items]);

  const visible = useMemo(() => {
    const query = search.trim().toLocaleLowerCase();
    return rows.filter(({ item, name, status }) => {
      const matchesStatus = filter === "attention" ? status === "low" || status === "out" : filter === "all" || status === filter;
      return matchesStatus && (!linkedItemId || item.food_item_id === linkedItemId) && name.includes(query);
    }).sort((a, b) => {
      // Only compare quantities that have the same stock unit.
      if (sort === "balance") {
        const unit = a.item.stock_unit.localeCompare(b.item.stock_unit);
        if (unit) return unit;
        if (a.item.remaining !== b.item.remaining) return a.item.remaining - b.item.remaining;
      }
      if (sort === "attention" && a.status !== b.status) {
        return attention[a.status] - attention[b.status];
      }
      return collator.compare(a.item.name_ar, b.item.name_ar);
    }).map(({ item, status }) => ({
      id: item.food_item_id,
      name: item.name_ar,
      unit: displayUnit(item.stock_unit),
      status,
      remaining: item.remaining,
      threshold: item.low_stock_threshold,
      purchased: item.purchased,
      consumed: item.consumed,
      adjusted: item.adjusted,
    }));
  }, [rows, filter, linkedItemId, search, sort]);

  function openAdjustment(id = items[0]?.food_item_id) {
    if (id) setAdjustmentItem(id);
  }

  return (
    <div className={styles.page}>
      <PageHeading title="Inventory" description="Stock balances and movements" actions={
        <>
          {isAdmin && <button ref={adjustButton} type="button" className="work-button work-primary" disabled={!items.length} onClick={() => openAdjustment()}>
            <Plus size={17} aria-hidden="true" /> Adjust Stock
          </button>}
          <Link className={isAdmin ? "work-button" : "work-button work-primary"} href="/dashboard/purchases">New Purchase</Link>
          {isAdmin && <Link className={styles.manage} href="/dashboard/food-items">Manage Food Items</Link>}
        </>
      } />

      <StockTotals totals={filters.map((status) => ({
        key: status,
        label: status === "all" ? "All items" : stockLabels[status],
        count: status === "all" ? items.length : counts[status],
        selected: !showMovements && !linkedItemId && filter === status,
        onClick: () => { setShowMovements(false); setFilter(status); },
      }))} />

      {isAdmin && <StockPlan plan={plan} />}

      <section className={`work-panel ${styles.panel}`} aria-labelledby="stock-view-title">
        <header className={styles.panelHeader}>
          <div className={styles.panelTitle}>
            <h2 id="stock-view-title">{showMovements ? "Recent Stock Adjustments" : "Stock Register"}</h2>
            <p className={styles.count} role="status">
              {showMovements ? `${adjustments.length} shown` : `${visible.length} of ${items.length} items`}
            </p>
            {!showMovements && (linkedItemId || filter === "attention") && <span className={styles.count}>
              {linkedItemId ? "Linked stock item" : "Low and out of stock"}
            </span>}
          </div>
          {!showMovements && (linkedItemId || filter === "attention") && <Link className="work-button" href="/dashboard/inventory" scroll={false}>Show All Items</Link>}
          {isAdmin && <div className={styles.viewSwitch} role="group" aria-label="Inventory view">
            <button type="button" aria-pressed={!showMovements} onClick={() => setShowMovements(false)}>Balances</button>
            <button type="button" aria-pressed={showMovements} onClick={() => setShowMovements(true)}>Adjustments</button>
          </div>}
        </header>
        {showMovements ? (
          adjustments.length === 0 ? <p className={styles.empty}>No stock adjustments have been recorded.</p> : (
            <ul className={styles.movementList} role="list">
              {adjustments.map((movement) => {
                const food = foodById.get(movement.food_item_id);
                return (
                  <li key={movement.id}>
                    <div>
                      <strong>{food ? <ItemName name={food.name_ar} /> : "Unknown item"}</strong>
                      <time dateTime={movement.created_at}>{movementDate.format(new Date(movement.created_at))}</time>
                    </div>
                    <p dir="auto">{movement.reason}</p>
                    <strong className={styles.movementAmount} data-direction={movement.quantity_change > 0 ? "add" : "remove"}>
                      {signedQuantity(movement.quantity_change)} {food && displayUnit(food.stock_unit)}
                    </strong>
                  </li>
                );
              })}
            </ul>
          )
        ) : (
          <>
            <div className={styles.tools}>
              <label className={styles.search}>
                <Search size={17} aria-hidden="true" />
                <span className="sr-only">Search inventory</span>
                <input type="search" value={search} onChange={(event) => setSearch(event.target.value)}
                  placeholder="Search" dir="auto" />
              </label>
              <label className={styles.sort}>
                <ArrowDownUp size={16} aria-hidden="true" />
                <span className="sr-only">Sort inventory</span>
                <select value={sort} onChange={(event) => setSort(event.target.value as Sort)}>
                  <option value="name">Item name</option>
                  <option value="attention">Stock urgency</option>
                  <option value="balance">Balance by unit</option>
                </select>
              </label>
            </div>
            {visible.length === 0 ? (
              <div className={styles.empty}>
                <p>{items.length ? "No matching inventory items." : "No inventory items are registered."}</p>
                {items.length > 0 && <button type="button" className={`work-button ${styles.clear}`} onClick={() => { setSearch(""); setFilter("all"); }}>Clear Filters</button>}
              </div>
            ) : <InventoryLedger items={visible} onAdjust={isAdmin ? openAdjustment : undefined} />}
          </>
        )}
      </section>

      {isAdmin && adjustmentItem && <InventoryDialog onClose={() => setAdjustmentItem(null)} fallbackFocus={() => adjustButton.current?.focus()}>
        <AdjustmentForm items={items} initialFoodId={adjustmentItem} />
      </InventoryDialog>}
    </div>
  );
}

function AdjustmentForm({ items, initialFoodId }: { items: InventoryItem[]; initialFoodId: string }) {
  const [state, action, pending] = useActionState(createInventoryAdjustment, initialState);
  const [foodId, setFoodId] = useState(initialFoodId);
  const [direction, setDirection] = useState<"add" | "remove">("add");
  const [quantity, setQuantity] = useState("");
  const [reason, setReason] = useState("");
  const chosen = items.find((item) => item.food_item_id === foodId);
  const unit = chosen ? displayUnit(chosen.stock_unit) : "";
  const delta = Number(quantity) * (direction === "add" ? 1 : -1);
  const projected = chosen && delta ? chosen.remaining + delta : null;

  useEffect(() => {
    if (!state.success) return;
    const frame = requestAnimationFrame(() => {
      setQuantity("");
      setReason("");
    });
    return () => cancelAnimationFrame(frame);
  }, [state]);

  return (
    <form action={action} className={styles.form} aria-busy={pending}>
      <label>Food item
        <select name="food_item_id" value={foodId} onChange={(event) => setFoodId(event.target.value)} required dir="rtl" lang="ar">
          {items.map((item) => <option key={item.food_item_id} value={item.food_item_id}>{item.name_ar}</option>)}
        </select>
      </label>
      {chosen && <dl className={styles.balanceSummary}>
        <div><dt>On hand</dt><dd>{formatQuantity(chosen.remaining)} {unit}</dd></div>
        <div><dt>Projected balance</dt><dd data-negative={projected !== null && projected < 0}>{projected === null ? "—" : `${formatQuantity(projected)} ${unit}`}</dd></div>
      </dl>}
      <fieldset>
        <legend>Movement</legend>
        <div className={styles.direction}>
          <button className="work-button" type="button" aria-pressed={direction === "add"} onClick={() => setDirection("add")}><Plus size={16} aria-hidden="true" /> Add Stock</button>
          <button className="work-button" type="button" aria-pressed={direction === "remove"} onClick={() => setDirection("remove")}><Minus size={16} aria-hidden="true" /> Remove Stock</button>
        </div>
      </fieldset>
      <label>Quantity {unit && `(${unit})`}
        <input type="number" inputMode="decimal" min="0.001" max="1000000" step="0.001" required
          value={quantity} onChange={(event) => setQuantity(event.target.value)} />
      </label>
      <input type="hidden" name="quantity_change" value={quantity && (direction === "add" ? quantity : `-${quantity}`)} />
      <label>Reason
        <textarea name="reason" value={reason} onChange={(event) => setReason(event.target.value)}
          rows={2} minLength={5} maxLength={300} required dir="auto" />
      </label>
      {direction === "remove" && <p className={styles.caution}>The resulting balance must be zero or higher.</p>}
      <ActionFeedback message={state.message} success={state.success} />
      <button className="work-button work-primary" disabled={pending || !chosen}>
        {pending ? "Saving…" : direction === "add" ? "Save Stock Increase" : "Save Stock Decrease"}
      </button>
    </form>
  );
}
