"use client";

import { ChevronDown, Plus, Trash2 } from "lucide-react";
import { useActionState, useEffect, useRef, useState } from "react";

import { ActionFeedback } from "@/components/action-feedback";
import { PageHeading } from "@/components/page-heading";
import { SubmissionKeyField } from "@/components/submission-key-field";
import { displayUnit } from "@/lib/format-numbers";

import { createPurchaseBill, type PurchaseActionState } from "./actions";
import styles from "./transactions.module.css";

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

const money = new Intl.NumberFormat("en-US", { maximumFractionDigits: 4 }).format;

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
  const focusLine = useRef<number | null>(null);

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

    return () => window.cancelAnimationFrame(frame);
  }, [state]);

  useEffect(() => {
    if (focusLine.current === null) return;
    document.getElementById(`purchase-food-${focusLine.current}`)?.focus();
    focusLine.current = null;
  }, [lines]);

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

    const key = nextKey.current++;
    focusLine.current = key;
    setLines((previous) => [...previous, emptyLine(key)]);
  }

  function removeLine(key: number) {
    if (lines.length === 1) return;

    const index = lines.findIndex((line) => line.key === key);
    focusLine.current = lines[index - 1]?.key ?? lines[index + 1]?.key ?? null;
    setLines((previous) => previous.filter((line) => line.key !== key));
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
    <form ref={formRef} action={action} className={`work-panel ${styles.editor}`} aria-labelledby="new-bill-heading">
      <SubmissionKeyField resetOn={state.billId} />

      <header className={styles.panelHeading}>
        <h2 id="new-bill-heading">New Purchase Bill</h2>
      </header>
      <div className={`${styles.panelBody} ${styles.fields}`}>
        <label className={styles.field}>
          Bill Date
          <input className={styles.input} type="date" name="bill_date" defaultValue={today} required />
        </label>
        <label className={styles.field}>
          <span>Supplier <span className={styles.optional}>(optional)</span></span>
          <input className={styles.input} type="text" name="supplier_name" aria-label="Supplier" maxLength={120} />
        </label>
        <label className={styles.field}>
          Currency
          <select
            className={styles.input}
            name="currency"
            value={currency}
            onChange={(event) => setCurrency(event.target.value as "IQD" | "USD")}
          >
            <option value="IQD">Iraqi Dinar (IQD)</option>
            <option value="USD">US Dollar (USD)</option>
          </select>
        </label>
        {currency === "USD" && (
          <label className={styles.field}>
            USD to IQD Rate
            <input
              className={styles.input}
              name="usd_to_iqd"
              type="number"
              inputMode="decimal"
              min="0.0001"
              step="0.0001"
              max="10000000"
              value={rate}
              onChange={(event) => setRate(event.target.value)}
              aria-label="Exchange rate in IQD per US dollar"
              placeholder="IQD per 1 USD"
              required
            />
          </label>
        )}
      </div>

      <section aria-labelledby="purchased-items-heading">
        <header className={`${styles.panelHeading} ${styles.subheading}`}>
          <div>
            <h2 id="purchased-items-heading">Purchased Items</h2>
            <p>{lines.length} of 30 items</p>
          </div>
          <button type="button" onClick={addLine} disabled={lines.length >= 30 || activeFoods.length === 0} className="work-button">
            <Plus size={16} aria-hidden="true" /> Add Item
          </button>
        </header>

        {activeFoods.length === 0 && (
          <div className={styles.panelBody}>
            <p className={styles.notice}>
              No active food items are available. Ask the Super Admin to register food items first.
            </p>
          </div>
        )}

        {lines.map((line, index) => {
          const food = activeFoods.find((item) => item.id === line.food_item_id);
          const isPackage = line.purchase_unit === "box" || line.purchase_unit === "bag";
          const lineTotal = Number(line.quantity || 0) * Number(line.unit_price || 0);
          const stockReceived = Number(line.quantity || 0) * Number(line.units_to_stock_unit || 0);

          return (
            <div key={line.key} className={`${styles.panelBody} ${styles.line}`} role="group" aria-labelledby={`purchase-line-${line.key}`}>
              <div className={styles.lineHeading}>
                <h3 id={`purchase-line-${line.key}`}>Item {index + 1}</h3>
                <button
                  type="button"
                  onClick={() => removeLine(line.key)}
                  disabled={lines.length === 1}
                  aria-label={`Remove item ${index + 1}`}
                  className={styles.remove}
                >
                  <Trash2 size={16} aria-hidden="true" />
                </button>
              </div>
              <div className={styles.purchaseFields}>
                <label className={styles.field}>
                  Food Item
                  <select
                    id={`purchase-food-${line.key}`}
                    className={styles.input}
                    value={line.food_item_id}
                    onChange={(event) => selectFood(line.key, event.target.value)}
                    required
                  >
                    <option value="">Select food item</option>
                    {activeFoods.map((item) => (
                      <option key={item.id} value={item.id} lang="ar">{item.name_ar}</option>
                    ))}
                  </select>
                </label>
                <label className={styles.field}>
                  Quantity
                  <input
                    className={styles.input}
                    type="number"
                    inputMode="decimal"
                    value={line.quantity}
                    onChange={(event) => updateLine(line.key, { quantity: event.target.value })}
                    min="0.001"
                    max="1000000"
                    step="0.001"
                    required
                  />
                </label>
                <label className={styles.field}>
                  Purchase Unit
                  <select
                    className={styles.input}
                    value={line.purchase_unit}
                    disabled={!food}
                    onChange={(event) => changeUnit(line, event.target.value)}
                  >
                    {(food ? purchaseUnits(food.stock_unit) : ["kg"]).map((unit) => (
                      <option key={unit} value={unit}>{displayUnit(unit)}</option>
                    ))}
                  </select>
                </label>
                <div className={styles.field}>
                  <label htmlFor={`conversion-${line.key}`}>Unit Conversion</label>
                  <input
                    id={`conversion-${line.key}`}
                    className={styles.input}
                    type="number"
                    inputMode="decimal"
                    value={line.units_to_stock_unit}
                    onChange={(event) => updateLine(line.key, { units_to_stock_unit: event.target.value })}
                    readOnly={!isPackage}
                    min="0.0001"
                    max="1000000"
                    step="0.0001"
                    aria-describedby={`conversion-hint-${line.key}`}
                    required
                  />
                  <p id={`conversion-hint-${line.key}`} className={styles.fieldHint}>
                    1 {line.purchase_unit} = {line.units_to_stock_unit || "?"} {food ? displayUnit(food.stock_unit) : "stock units"}
                  </p>
                </div>
                <label className={styles.field}>
                  Price per Unit ({currency})
                  <input
                    className={styles.input}
                    type="number"
                    inputMode="decimal"
                    value={line.unit_price}
                    onChange={(event) => updateLine(line.key, { unit_price: event.target.value })}
                    min="0"
                    max="10000000000"
                    step="0.0001"
                    aria-label="Unit price"
                    placeholder="0"
                    required
                  />
                </label>
              </div>
              <dl className={styles.lineTotals}>
                <div>
                  <dt>Stock Received</dt>
                  <dd>{money(stockReceived)} {food ? displayUnit(food.stock_unit) : ""}</dd>
                </div>
                <div>
                  <dt>Line Total</dt>
                  <dd>{money(lineTotal)} {currency}</dd>
                </div>
              </dl>
            </div>
          );
        })}
      </section>

      <footer className={styles.panelFooter}>
        <label className={styles.field}>
          <span>Notes <span className={styles.optional}>(optional)</span></span>
          <textarea className={styles.input} name="notes" rows={2} maxLength={500} aria-label="Bill notes" />
        </label>
        <dl className={styles.billTotal}>
          <div>
            <dt>Grand Total</dt>
            <dd>{money(billTotal)} {currency}</dd>
          </div>
          {currency === "USD" && rateNumber > 0 && (
            <div>
              <dt>IQD Equivalent</dt>
              <dd>{money(billTotal * rateNumber)} IQD</dd>
            </div>
          )}
        </dl>
        <p className={styles.fieldHint}>The database calculates the final total when you save the bill.</p>
        <input
          type="hidden"
          name="items_json"
          value={JSON.stringify(lines.map(({ food_item_id, quantity, purchase_unit, units_to_stock_unit, unit_price }) => ({
            food_item_id,
            quantity,
            purchase_unit,
            units_to_stock_unit,
            unit_price,
          })))}
        />
        <ActionFeedback message={state.message} success={state.success} />
        <button type="submit" disabled={pending || activeFoods.length === 0} className={`work-button work-primary ${styles.saveButton}`}>
          {pending ? "Saving Bill..." : "Save Purchase Bill"}
        </button>
      </footer>
    </form>
  );
}

function PurchaseHistory({ bills }: { bills: BillHistory[] }) {
  return (
    <section id="purchase-history" className={`work-panel ${styles.history}`} aria-labelledby="purchase-history-heading">
      <header className={styles.panelHeading}>
        <div>
          <h2 id="purchase-history-heading">Recent Purchase Bills</h2>
          <p>{bills.length > 0 ? `${bills.length} shown · Up to 20 recent bills` : "Up to 20 recent bills"}</p>
        </div>
      </header>
      {bills.length === 0 ? (
        <p className={styles.empty}>No purchase bills yet.</p>
      ) : (
        bills.map((bill) => (
          <details key={bill.id}>
            <summary className={styles.summary}>
              <span>
                <strong dir="auto">{bill.supplier_name || "No supplier"}</strong>
                <span className={styles.meta}>
                  <time dateTime={bill.bill_date}>{bill.bill_date}</time> · {bill.items.length} {bill.items.length === 1 ? "item" : "items"}
                </span>
              </span>
              <strong className={styles.summaryValue}>{money(bill.total)} {bill.currency}</strong>
              <ChevronDown size={16} aria-hidden="true" />
            </summary>
            <div className={styles.historyBody}>
              <ul>
                {bill.items.map((item) => (
                  <li key={item.id}>
                    <span>
                      <bdi>{item.name_ar}</bdi>
                      <span className={styles.meta}>
                        {item.quantity} {displayUnit(item.purchase_unit)} · +{money(item.stock_quantity)} {displayUnit(item.stock_unit)}
                      </span>
                    </span>
                    <strong>{money(item.line_total)} {bill.currency}</strong>
                  </li>
                ))}
              </ul>
              {bill.currency === "USD" && bill.usd_to_iqd !== null && (
                <div className={styles.note}>
                  <p className={styles.meta}>Exchange rate · 1 USD = {money(bill.usd_to_iqd)} IQD</p>
                  <p className={styles.measure}>Equivalent · {money(bill.total * bill.usd_to_iqd)} IQD</p>
                </div>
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
    <div className={styles.stack}>
      <PageHeading
        title="Purchases"
        description="Record supplier bills and incoming stock."
        actions={<a className="work-button" href="#purchase-history">Purchase History</a>}
      />
      <div className={styles.workspace}>
        <PurchaseForm foods={foods} today={today} />
        <PurchaseHistory bills={bills} />
      </div>
    </div>
  );
}
