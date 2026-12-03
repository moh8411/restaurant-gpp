"use client";

import { useMemo, useRef, useState } from "react";
import Link from "next/link";
import { ChevronLeft, ChevronRight, Filter, Minus, Plus, Search } from "lucide-react";
import { PageHeading } from "@/components/page-heading";
import { InventoryDialog, InventoryLedger, StockTotals, type StockStatus } from "../inventory-ledger";
import styles from "../inventory.module.css";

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

type StockFilter = "all" | "instock" | "low" | "out";
const PAGE_SIZE = 8;
const formatQuantity = new Intl.NumberFormat("en-US", { maximumFractionDigits: 3 }).format;

function statusOf(item: InventoryItem): Exclude<StockStatus, "inactive"> {
  if (item.remaining <= 0) return "out";
  if (item.threshold !== null && item.remaining <= item.threshold) return "low";
  return "available";
}

export default function InventoryUI({ items, isAdmin }: { items: InventoryItem[]; isAdmin: boolean }) {
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<StockFilter>("all");
  const [page, setPage] = useState(1);
  const [adjustmentOpen, setAdjustmentOpen] = useState(false);
  const [selectedItemId, setSelectedItemId] = useState("");
  const [adjustmentType, setAdjustmentType] = useState<"add" | "remove">("add");
  const [quantity, setQuantity] = useState("");
  const [reason, setReason] = useState("");
  const adjustButton = useRef<HTMLButtonElement>(null);

  const active = items.filter((item) => item.active);
  const out = active.filter((item) => statusOf(item) === "out").length;
  const low = active.filter((item) => statusOf(item) === "low").length;

  const filtered = useMemo(() => {
    const term = query.toLocaleLowerCase().trim();
    const status = filter === "instock" ? "available" : filter;
    return items.filter((item) => (status === "all" || statusOf(item) === status) && item.name.toLocaleLowerCase().includes(term));
  }, [items, query, filter]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const currentPage = Math.min(page, totalPages);
  const visible = filtered.slice((currentPage - 1) * PAGE_SIZE, currentPage * PAGE_SIZE);
  const selectedItem = items.find((item) => item.id === selectedItemId);

  function selectFilter(next: StockFilter) {
    setFilter(next);
    setPage(1);
  }

  function openAdjustment(itemId = selectedItemId) {
    setSelectedItemId(itemId);
    setAdjustmentOpen(true);
  }

  return (
    <div className={styles.page}>
      <PageHeading title="Inventory Management" description="Read-only inventory preview" actions={
        <>
          <Link href="/dashboard/purchases" className="work-button work-primary"><Plus size={17} aria-hidden="true" /> New Purchase</Link>
          {isAdmin && <button ref={adjustButton} type="button" className="work-button" onClick={() => openAdjustment()}>Adjustment</button>}
        </>
      } />

      <StockTotals totals={[
        { key: "all", label: "Total Items", count: items.length },
        { key: "available", label: "Active Items", count: active.length },
        { key: "low", label: "Low Stock", count: low },
        { key: "out", label: "Out of Stock", count: out },
      ]} />

      <section className={`work-panel ${styles.panel}`} aria-labelledby="preview-ledger-heading">
        <header className={styles.panelHeader}>
          <div className={styles.panelTitle}>
            <h2 id="preview-ledger-heading">Food Inventory</h2>
            <p className={styles.count} role="status">{filtered.length} item{filtered.length === 1 ? "" : "s"}</p>
          </div>
        </header>

        <div className={styles.tools}>
          <label className={styles.search}>
            <Search size={17} aria-hidden="true" />
            <span className="sr-only">Search food items</span>
            <input type="search" value={query} placeholder="Search items" dir="auto" onChange={(event) => {
              setQuery(event.target.value);
              setPage(1);
            }} />
          </label>
          <label className={styles.sort}>
            <Filter size={16} aria-hidden="true" />
            <span className="sr-only">Filter stock status</span>
            <select value={filter} onChange={(event) => selectFilter(event.target.value as StockFilter)}>
              <option value="all">All Items</option>
              <option value="instock">In Stock</option>
              <option value="low">Low Stock</option>
              <option value="out">Out of Stock</option>
            </select>
          </label>
        </div>

        {visible.length ? (
          <InventoryLedger items={visible.map((item) => ({ ...item, status: statusOf(item) }))} onAdjust={isAdmin ? openAdjustment : undefined} preview />
        ) : (
          <div className={styles.empty}>
            <p>No inventory items match your search.</p>
            <button type="button" className={`work-button ${styles.clear}`} onClick={() => { setQuery(""); selectFilter("all"); }}>Clear filters</button>
          </div>
        )}

        {filtered.length > PAGE_SIZE && (
          <nav className={styles.pagination} aria-label="Inventory pagination">
            <p className={styles.count}>Showing {(currentPage - 1) * PAGE_SIZE + 1}–{Math.min(currentPage * PAGE_SIZE, filtered.length)} of {filtered.length}</p>
            <div>
              <button type="button" className="work-button" aria-label="Previous inventory page" disabled={currentPage === 1} onClick={() => setPage(currentPage - 1)}><ChevronLeft size={18} aria-hidden="true" /></button>
              <span className={styles.count}>{currentPage} / {totalPages}</span>
              <button type="button" className="work-button" aria-label="Next inventory page" disabled={currentPage === totalPages} onClick={() => setPage(currentPage + 1)}><ChevronRight size={18} aria-hidden="true" /></button>
            </div>
          </nav>
        )}
      </section>

      {isAdmin && adjustmentOpen && (
        <InventoryDialog onClose={() => setAdjustmentOpen(false)} fallbackFocus={() => adjustButton.current?.focus()}>
          <form className={styles.form} onSubmit={(event) => event.preventDefault()}>
            <div className={styles.previewNote}>
              <p><strong>Preview mode: saving is disabled</strong></p>
              <Link href="/dashboard/inventory">Open existing stock adjustment form</Link>
            </div>
            <label>Food Item
              <select name="food_item_id" required value={selectedItemId} onChange={(event) => setSelectedItemId(event.target.value)} dir="auto">
                <option value="">Select food item</option>
                {active.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
              </select>
            </label>
            {selectedItem && <dl className={styles.balanceSummary}>
              <div><dt>Current stock</dt><dd>{formatQuantity(selectedItem.remaining)} {selectedItem.unit}</dd></div>
            </dl>}
            <fieldset>
              <legend>Adjustment Type</legend>
              <div className={styles.direction}>
                <button type="button" className="work-button" aria-pressed={adjustmentType === "add"} onClick={() => setAdjustmentType("add")}><Plus size={16} aria-hidden="true" /> Add Stock</button>
                <button type="button" className="work-button" aria-pressed={adjustmentType === "remove"} onClick={() => setAdjustmentType("remove")}><Minus size={16} aria-hidden="true" /> Remove</button>
              </div>
            </fieldset>
            <label>Quantity {selectedItem && `(${selectedItem.unit})`}
              <input type="number" name="quantity" min="0.001" step="any" inputMode="decimal" required aria-label="Adjustment quantity"
                value={quantity} onChange={(event) => setQuantity(event.target.value)} />
            </label>
            <label>Reason
              <textarea name="reason" minLength={3} rows={2} required dir="auto" aria-label="Reason for stock adjustment"
                value={reason} onChange={(event) => setReason(event.target.value)} />
            </label>
          </form>
        </InventoryDialog>
      )}
    </div>
  );
}
