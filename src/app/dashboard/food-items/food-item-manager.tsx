"use client";

import { useActionState, useId, useState } from "react";
import { ChevronUp, Pencil, Plus, Search } from "lucide-react";

import { PageHeading, SummaryStrip } from "@/components/page-heading";
import { ActionFeedback } from "@/components/action-feedback";

import {
  createFoodItem,
  updateFoodItem,
  setFoodItemStatus,
  type FoodActionState,
} from "./actions";
import styles from "../companies/directory.module.css";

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

const initialState: FoodActionState = { success: false, message: "" };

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
  if (unit === "kg") return ["kg", "g", "box", "bag"];
  if (unit === "l") return ["l", "ml", "box", "bag"];
  return ["pcs", "box", "bag"];
}

function fixedConversion(stock: StockUnit, purchase: string) {
  if (stock === "kg" && purchase === "g") return 0.001;
  if (stock === "l" && purchase === "ml") return 0.001;
  return 1;
}

function FoodItemForm({ item }: { item?: FoodItem }) {
  const id = useId();
  const isEditing = Boolean(item);
  const [stockUnit, setStockUnit] = useState<StockUnit>(item?.stock_unit ?? "kg");
  const [purchaseUnit, setPurchaseUnit] = useState(item?.default_purchase_unit ?? "kg");
  const [conversion, setConversion] = useState(String(item?.default_units_to_stock_unit ?? 1));
  const [state, action, pending] = useActionState(isEditing ? updateFoodItem : createFoodItem, initialState);
  const isPackage = purchaseUnit === "box" || purchaseUnit === "bag";
  const stockUnitLabel = stockUnit === "l" ? "L" : stockUnit;

  function changeStockUnit(unit: StockUnit) {
    setStockUnit(unit);
    setPurchaseUnit(unit);
    setConversion("1");
  }

  function changePurchaseUnit(unit: string) {
    setPurchaseUnit(unit);
    setConversion(unit === "box" || unit === "bag" ? "" : String(fixedConversion(stockUnit, unit)));
  }

  return (
    <form
      action={action}
      className={styles.form}
      onReset={(event) => {
        if (isEditing) {
          // Keep the controlled unit selections when the server action resets the form.
          event.preventDefault();
        } else {
          changeStockUnit("kg");
        }
      }}
    >
      {item && <input type="hidden" name="itemId" value={item.id} />}
      {isEditing ? (
        <h3 className={styles.panelTitle}>Edit Food Item</h3>
      ) : (
        <h2 className={styles.panelTitle}>Add Food Item</h2>
      )}

      <div className={styles.field}>
        <label htmlFor={`${id}-name`} className={styles.fieldLabel}>Food Name (Arabic)</label>
        <input
          id={`${id}-name`}
          name="name_ar"
          dir="rtl"
          lang="ar"
          defaultValue={item?.name_ar ?? ""}
          aria-label="Food name in Arabic"
          placeholder="مثال: أرز"
          className={styles.input}
          minLength={2}
          maxLength={120}
          required
        />
      </div>

      <div className={styles.formFields}>
        <div className={styles.field}>
          <label htmlFor={`${id}-stock-unit`} className={styles.fieldLabel}>Inventory Unit</label>
          <select
            id={`${id}-stock-unit`}
            name="stock_unit"
            value={stockUnit}
            onChange={(event) => changeStockUnit(event.target.value as StockUnit)}
            disabled={isEditing}
            aria-describedby={`${id}-stock-unit-hint`}
            className={styles.input}
          >
            <option value="kg">Kilogram (kg)</option>
            <option value="l">Liter (L)</option>
            <option value="pcs">Piece (pcs)</option>
          </select>
          {isEditing && <input type="hidden" name="stock_unit" value={stockUnit} />}
          <p id={`${id}-stock-unit-hint`} className={styles.helper}>
            {isEditing ? "Inventory unit is locked after creation." : "Use this unit to track remaining stock."}
          </p>
        </div>

        <div className={styles.field}>
          <label htmlFor={`${id}-purchase-unit`} className={styles.fieldLabel}>Default Purchase Unit</label>
          <select
            id={`${id}-purchase-unit`}
            name="default_purchase_unit"
            value={purchaseUnit}
            onChange={(event) => changePurchaseUnit(event.target.value)}
            className={styles.input}
          >
            {allowedPurchaseUnits(stockUnit).map((unit) => (
              <option key={unit} value={unit}>{unitLabels[unit]}</option>
            ))}
          </select>
        </div>

        <div className={styles.field}>
          <label htmlFor={`${id}-conversion`} className={styles.fieldLabel}>Quantity in Inventory Units</label>
          <input
            id={`${id}-conversion`}
            type="number"
            name="default_units_to_stock_unit"
            value={conversion}
            onChange={(event) => setConversion(event.target.value)}
            readOnly={!isPackage}
            step="0.0001"
            min="0.0001"
            aria-describedby={`${id}-conversion-hint`}
            className={styles.input}
            required
          />
          <p id={`${id}-conversion-hint`} className={styles.helper}>
            1 {purchaseUnit} = {conversion || "?"} {stockUnitLabel}.
            {isPackage && " Enter the quantity in one package."}
          </p>
        </div>

        <div className={styles.field}>
          <label htmlFor={`${id}-threshold`} className={styles.fieldLabel}>Low Stock Alert Threshold</label>
          <input
            id={`${id}-threshold`}
            type="number"
            name="low_stock_threshold"
            defaultValue={item?.low_stock_threshold ?? 0}
            min="0"
            step="0.001"
            aria-describedby={`${id}-threshold-hint`}
            className={styles.input}
            required
          />
          <p id={`${id}-threshold-hint`} className={styles.helper}>
            Set the remaining stock in {stockUnitLabel} that triggers an alert.
          </p>
        </div>
      </div>

      <ActionFeedback message={state.message} success={state.success} />
      <button type="submit" disabled={pending} className="work-button work-primary">
        {pending ? "Saving..." : isEditing ? "Save Changes" : "Add Food Item"}
      </button>
    </form>
  );
}

function FoodItemRow({ item }: { item: FoodItem }) {
  const [editing, setEditing] = useState(false);
  const [status, statusAction, statusPending] = useActionState(setFoodItemStatus, initialState);
  const editorId = `food-editor-${item.id}`;
  const unit = item.stock_unit === "l" ? "L" : item.stock_unit;

  return (
    <li className={styles.record}>
      <div className={`${styles.row} ${styles.foodRow}`}>
        <h3 className={styles.identity}><bdi lang="ar" dir="rtl">{item.name_ar}</bdi></h3>
        <span className={`${styles.status} md:order-3`} data-active={item.is_active}>
          {item.is_active ? "Active" : "Inactive"}
        </span>
        <dl className={`${styles.recordFacts} md:order-2`}>
          <div>
            <dt>Inventory unit</dt>
            <dd>{unit}</dd>
          </div>
          <div>
            <dt>Purchase conversion</dt>
            <dd>1 {item.default_purchase_unit} = {item.default_units_to_stock_unit} {unit}</dd>
          </div>
          <div>
            <dt>Low stock alert</dt>
            <dd>{item.low_stock_threshold} {unit}</dd>
          </div>
        </dl>
        <button
          type="button"
          className={`work-button ${styles.rowAction} md:order-4`}
          aria-expanded={editing}
          aria-controls={editorId}
          onClick={() => setEditing(!editing)}
        >
          {editing ? <ChevronUp size={16} aria-hidden="true" /> : <Pencil size={15} aria-hidden="true" />}
          {editing ? "Close Editor" : "Edit Item"}
          <span className="sr-only"><bdi lang="ar" dir="rtl">{item.name_ar}</bdi></span>
        </button>
      </div>

      <div id={editorId} className={styles.editor} hidden={!editing}>
        {editing && (
          <>
            <FoodItemForm item={item} />
            <form action={statusAction} className={styles.form}>
              <input type="hidden" name="itemId" value={item.id} />
              <input type="hidden" name="isActive" value={item.is_active ? "false" : "true"} />
              <button
                type="submit"
                disabled={statusPending}
                className={`work-button ${item.is_active ? styles.danger : ""}`}
              >
                {statusPending ? "Updating..." : item.is_active ? "Deactivate Item" : "Activate Item"}
              </button>
              <ActionFeedback message={status.message} success={status.success} />
            </form>
          </>
        )}
      </div>
    </li>
  );
}

const filters = [["all", "All"], ["active", "Active"], ["inactive", "Inactive"]] as const;

export default function FoodItemManager({ items }: { items: FoodItem[] }) {
  const [adding, setAdding] = useState(false);
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState<(typeof filters)[number][0]>("all");
  const activeCount = items.filter((item) => item.is_active).length;
  const query = search.trim().toLocaleLowerCase();

  const filtered = items.filter((item) =>
    item.name_ar.toLocaleLowerCase().includes(query) &&
    (filter === "all" || item.is_active === (filter === "active"))
  );

  return (
    <div className={styles.page}>
      <PageHeading
        title="Food Items"
        description="Set Arabic names, units, purchase conversions, and low stock alerts."
        actions={
          <button
            type="button"
            className="work-button work-primary"
            aria-expanded={adding}
            aria-controls="create-food-item"
            onClick={() => setAdding(!adding)}
          >
            {adding ? <ChevronUp size={18} aria-hidden="true" /> : <Plus size={18} aria-hidden="true" />}
            Add Food Item
          </button>
        }
      />

      <div id="create-food-item" hidden={!adding} className={`work-panel ${styles.formPanel}`}>
        <FoodItemForm />
      </div>

      <SummaryStrip items={[
        { label: "Total items", value: items.length },
        { label: "Active", value: activeCount },
        { label: "Inactive", value: items.length - activeCount },
      ]} />

      <section className={`work-panel ${styles.section}`} aria-labelledby="registered-food-items">
        <h2 id="registered-food-items" className={styles.sectionTitle}>
          Registered Items <span role="status">({filtered.length})</span>
        </h2>
        <div className={styles.toolbar}>
          <div className={styles.search}>
            <Search size={17} aria-hidden="true" />
            <input
              type="search"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Search Arabic food names"
              aria-label="Search food items"
              className={`${styles.input} ${styles.searchInput}`}
            />
          </div>
          <div className={styles.filters} role="group" aria-label="Food item status">
            {filters.map(([value, label]) => (
              <button
                type="button"
                key={value}
                onClick={() => setFilter(value)}
                aria-pressed={filter === value}
                className="work-button"
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        {filtered.length ? (
          <>
            <div className={`${styles.listHeader} ${styles.foodRow}`} aria-hidden="true">
              <span>Food item</span><span>Units &amp; stock alerts</span><span>Status</span><span>Actions</span>
            </div>
            <ul role="list">
              {filtered.map((item) => <FoodItemRow key={item.id} item={item} />)}
            </ul>
          </>
        ) : (
          <p className={styles.empty}>
            <strong>No food items found</strong>
            {items.length ? "Try a different name or status." : "Add a food item to define its stock and purchase units."}
          </p>
        )}
      </section>
    </div>
  );
}
