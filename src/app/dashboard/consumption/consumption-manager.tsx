"use client";

import { ChevronDown, Plus, Trash2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useActionState, useEffect, useRef, useState } from "react";

import { ActionFeedback } from "@/components/action-feedback";
import { PageHeading } from "@/components/page-heading";
import { SubmissionKeyField } from "@/components/submission-key-field";
import { displayUnit } from "@/lib/format-numbers";

import styles from "../purchases/transactions.module.css";
import { createConsumption, type ConsumptionActionState } from "./actions";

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

const quantityText = new Intl.NumberFormat("en-US", { maximumFractionDigits: 3 }).format;

function mealLabel(value: string) {
  return meals.find((meal) => meal.value === value)
    ?.label ?? value;
}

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
  const focusLine = useRef<number | null>(null);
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

  useEffect(() => {
    if (focusLine.current === null) return;
    document.getElementById(`usage-food-${focusLine.current}`)?.focus();
    focusLine.current = null;
  }, [lines]);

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

  return (
    <form ref={formRef} action={action} className={`work-panel ${styles.editor}`} aria-labelledby="new-usage-heading">
      <SubmissionKeyField resetOn={state.recordId} />
      <header className={styles.panelHeading}>
        <h2 id="new-usage-heading">New Consumption Record</h2>
      </header>
      <div className={`${styles.panelBody} ${styles.usageFields}`}>
        <label className={styles.field}>
          Consumption Date
          <input
            className={styles.input}
            type="date"
            name="consumption_date"
            defaultValue={today}
            max={today}
            required
          />
        </label>
        <fieldset className={styles.field}>
          <legend className="mb-1">Meal</legend>
          <div className={styles.mealPicker}>
            {meals.map((option) => (
              <button
                className="work-button"
                key={option.value}
                type="button"
                onClick={() => setMeal(option.value)}
                aria-pressed={meal === option.value}
              >
                {option.label}
              </button>
            ))}
          </div>
          <input type="hidden" name="meal" value={meal} />
        </fieldset>
      </div>

      <section aria-labelledby="food-used-heading">
        <header className={`${styles.panelHeading} ${styles.subheading}`}>
          <div>
            <h2 id="food-used-heading">Food Used</h2>
            <p>{totalSelected} selected · Maximum 30 items</p>
          </div>
          <button
            type="button"
            onClick={addLine}
            disabled={lines.length >= 30 || activeFoods.length === 0}
            className="work-button"
          >
            <Plus size={16} aria-hidden="true" /> Add Food
          </button>
        </header>

        {activeFoods.length === 0 && (
          <div className={styles.panelBody}>
            <p className={styles.notice}>
              No active food items available. Ask the Super Admin to register food items first.
            </p>
          </div>
        )}

        {lines.map((line, index) => {
          const selectedFood = activeFoods.find((food) => food.food_item_id === line.food_item_id);
          const available = Number(selectedFood?.remaining ?? 0);
          const requested = Number(line.quantity || 0);
          const insufficient = selectedFood !== undefined && requested > available;
          const unit = selectedFood ? displayUnit(selectedFood.stock_unit) : "";
          const stockDetailsId = `usage-stock-${line.key}`;
          const errorId = `usage-error-${line.key}`;

          return (
            <div key={line.key} className={`${styles.panelBody} ${styles.line}`} role="group" aria-labelledby={`usage-line-${line.key}`}>
              <div className={styles.lineHeading}>
                <h3 id={`usage-line-${line.key}`}>Food Item {index + 1}</h3>
                <button
                  type="button"
                  onClick={() => removeLine(line.key)}
                  disabled={lines.length === 1}
                  aria-label={`Remove food item ${index + 1}`}
                  className={styles.remove}
                >
                  <Trash2 size={16} aria-hidden="true" />
                </button>
              </div>
              <div className={styles.usageFields}>
                <label className={styles.field}>
                  Food Name
                  <select
                    id={`usage-food-${line.key}`}
                    className={styles.input}
                    value={line.food_item_id}
                    onChange={(event) => updateLine(line.key, { food_item_id: event.target.value, quantity: "" })}
                    required
                  >
                    <option value="">Select food item</option>
                    {activeFoods.map((food) => {
                      const alreadySelected = lines.some(
                        (other) => other.key !== line.key && other.food_item_id === food.food_item_id
                      );

                      return (
                        <option key={food.food_item_id} value={food.food_item_id} lang="ar" disabled={alreadySelected}>
                          {food.name_ar}
                        </option>
                      );
                    })}
                  </select>
                </label>

                <div className={styles.field}>
                  <label htmlFor={`usage-quantity-${line.key}`}>Quantity Used{unit ? ` (${unit})` : ""}</label>
                  <input
                    id={`usage-quantity-${line.key}`}
                    className={styles.input}
                    type="number"
                    inputMode="decimal"
                    value={line.quantity}
                    onChange={(event) => updateLine(line.key, { quantity: event.target.value })}
                    min="0.001"
                    max="1000000"
                    step="0.001"
                    aria-label="Quantity used"
                    aria-invalid={insufficient || undefined}
                    aria-describedby={insufficient ? `${errorId} ${stockDetailsId}` : selectedFood ? stockDetailsId : undefined}
                    placeholder="Enter quantity used"
                    required
                  />
                  {insufficient && (
                    <p id={errorId} className={styles.fieldError} role="status">Quantity exceeds available stock.</p>
                  )}
                </div>
              </div>
              {selectedFood && (
                <dl id={stockDetailsId} className={styles.stockDetails}>
                  <div>
                    <dt>Available Stock</dt>
                    <dd>{quantityText(available)} {unit}</dd>
                  </div>
                  {requested > 0 && !insufficient && (
                    <div>
                      <dt>Expected Remaining</dt>
                      <dd>{quantityText(available - requested)} {unit}</dd>
                    </div>
                  )}
                </dl>
              )}
            </div>
          );
        })}
      </section>

      <footer className={styles.panelFooter}>
        <label className={styles.field}>
          <span>Notes <span className={styles.optional}>(optional)</span></span>
          <textarea className={styles.input} name="notes" rows={2} maxLength={500} aria-label="Consumption notes" />
        </label>
        <input
          type="hidden"
          name="items_json"
          value={JSON.stringify(lines.map(({ food_item_id, quantity }) => ({ food_item_id, quantity })))}
        />
        <p className={styles.fieldHint}>Saving deducts these quantities from inventory.</p>
        <ActionFeedback message={state.message} success={state.success} />
        <button
          type="submit"
          disabled={pending || activeFoods.length === 0 || hasInsufficientStock}
          className={`work-button work-primary ${styles.saveButton}`}
        >
          {pending ? "Saving Consumption..." : "Save Consumption"}
        </button>
      </footer>
    </form>
  );
}

function ConsumptionHistoryList({ records }: { records: ConsumptionHistory[] }) {
  return (
    <section id="usage-history" className={`work-panel ${styles.history}`} aria-labelledby="usage-history-heading">
      <header className={styles.panelHeading}>
        <div>
          <h2 id="usage-history-heading">Recent Consumption</h2>
          <p>{records.length > 0 ? `${records.length} shown · Up to 20 recent records` : "Up to 20 recent records"}</p>
        </div>
      </header>
      {records.length === 0 ? (
        <p className={styles.empty}>No consumption records yet.</p>
      ) : (
        records.map((record) => (
          <details key={record.id}>
            <summary className={styles.summary}>
              <span>
                <strong>{mealLabel(record.meal)}</strong>
                <span className={styles.meta}>
                  <time dateTime={record.consumption_date}>{record.consumption_date}</time> · <bdi>{record.created_by_username}</bdi>
                </span>
              </span>
              <strong className={styles.summaryValue}>
                {record.items.length} {record.items.length === 1 ? "item" : "items"}
              </strong>
              <ChevronDown size={16} aria-hidden="true" />
            </summary>
            <div className={styles.historyBody}>
              <ul>
                {record.items.map((item) => (
                  <li key={item.id}>
                    <bdi>{item.name_ar}</bdi>
                    <strong className={styles.measure}>−{quantityText(item.quantity)} {displayUnit(item.stock_unit)}</strong>
                  </li>
                ))}
              </ul>
              {record.notes && <p className={styles.note} dir="auto">{record.notes}</p>}
            </div>
          </details>
        ))
      )}
    </section>
  );
}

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
    <div className={styles.stack}>
      <PageHeading
        title="Daily Food Consumption"
        description="Record ingredients used at each meal."
        actions={<a className="work-button" href="#usage-history">Consumption History</a>}
      />
      <div className={styles.workspace}>
        <ConsumptionForm foods={foods} today={today} />
        <ConsumptionHistoryList records={records} />
      </div>
    </div>
  );
}
