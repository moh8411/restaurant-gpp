import { useId, useLayoutEffect, useRef, type ReactNode } from "react";
import { ChevronDown } from "lucide-react";
import styles from "./inventory.module.css";

export const stockLabels = {
  available: "In stock",
  low: "Low stock",
  out: "Out of stock",
  inactive: "Inactive",
} as const;

export type StockStatus = keyof typeof stockLabels;

export type LedgerItem = {
  id: string;
  name: string;
  status: StockStatus;
  unit: string;
  remaining: number;
  threshold: number | null;
  purchased: number;
  consumed: number;
  adjusted: number;
};

const quantityFormatter = new Intl.NumberFormat("en-US", { maximumFractionDigits: 4 });
const previewFormatter = new Intl.NumberFormat("en-US", { maximumFractionDigits: 3 });

export function formatQuantity(value: number) {
  return quantityFormatter.format(value);
}

export function signedQuantity(value: number) {
  return (value > 0 ? "+" : "") + formatQuantity(value);
}

export function ItemName({ name }: { name: string }) {
  return <bdi lang={/\p{Script=Arabic}/u.test(name) ? "ar" : undefined} dir="auto">{name}</bdi>;
}

type Total = {
  key: StockStatus | "all";
  label: string;
  count: number;
  selected?: boolean;
  onClick?: () => void;
};

export function StockTotals({ totals }: { totals: Total[] }) {
  return (
    <div className={styles.totals} data-count={totals.length} role="group" aria-label="Inventory totals">
      {totals.map(({ key, label, count, selected, onClick }) => {
        const content = <><span>{label}</span><strong>{count}</strong></>;
        const needsAttention = count > 0 && (key === "low" || key === "out");
        return onClick ? (
          <button type="button" key={key} data-stock={key} data-attention={needsAttention} aria-pressed={selected} onClick={onClick}>
            {content}
          </button>
        ) : <div key={key} data-stock={key} data-attention={needsAttention}>{content}</div>;
      })}
    </div>
  );
}

const balanceColumns = [
  { key: "threshold", label: "Low threshold" },
  { key: "purchased", label: "Purchased" },
  { key: "consumed", label: "Consumed" },
  { key: "adjusted", label: "Net adjustment" },
] as const;

function StockStatusLabel({ status }: { status: StockStatus }) {
  return <span className={styles.status} data-stock={status}>{stockLabels[status]}</span>;
}

export function InventoryLedger({ items, onAdjust, preview = false }: {
  items: LedgerItem[];
  onAdjust?: (id: string) => void;
  preview?: boolean;
}) {
  const columns = preview ? balanceColumns.slice(1) : balanceColumns;
  const onHand = preview ? "Remaining" : "On hand";
  const format = preview ? previewFormatter.format : formatQuantity;
  function columnLabel(column: (typeof balanceColumns)[number]) {
    return preview && column.key === "adjusted" ? "Adjusted" : column.label;
  }
  function amount(value: number | null, unit: string, signed = false) {
    if (value === null) return "—";
    return <>{signed ? signedQuantity(value) : format(value)} {unit && <small>{unit}</small>}</>;
  }

  return (
    <div className={styles.ledger}>
      <div className={styles.tableRegion} role="region" aria-label="Inventory balances" tabIndex={0}>
        <table className={styles.table}>
          <thead>
            <tr>
              <th scope="col">Item</th>
              <th scope="col">Status</th>
              <th scope="col" className={styles.onHand}>{onHand}</th>
              {columns.map((column) => <th scope="col" key={column.key} className={styles.number}>{columnLabel(column)}</th>)}
              {onAdjust && !preview && <th scope="col" className={styles.number}>Action</th>}
            </tr>
          </thead>
          <tbody>
            {items.map(({ id, name, status, unit, remaining, ...balances }) => (
              <tr key={id}>
                <th scope="row"><ItemName name={name} /></th>
                <td><StockStatusLabel status={status} /></td>
                <td className={styles.onHand} data-stock={status}>{amount(remaining, unit)}</td>
                {columns.map(({ key }) => (
                  <td className={styles.number} key={key}>{amount(balances[key], unit, !preview && key === "adjusted")}</td>
                ))}
                {onAdjust && !preview && <td className={styles.number}>
                  <button className={styles.rowAction} type="button" onClick={() => onAdjust(id)} aria-label={`Adjust stock: ${name}`}>Adjust</button>
                </td>}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <ul className={styles.mobileLedger} role="list" aria-label="Inventory balances">
        {items.map(({ id, name, status, unit, remaining, ...balances }) => (
          <li key={id}>
            <details>
              <summary>
                <span className={styles.itemIdentity}>
                  <strong><ItemName name={name} /></strong>
                  <StockStatusLabel status={status} />
                </span>
                <span className={styles.itemBalance} data-stock={status}>
                  <span>{onHand}</span>
                  <strong>{amount(remaining, unit)}</strong>
                </span>
                <ChevronDown className={styles.disclosureIcon} size={16} aria-hidden="true" />
              </summary>
              <div className={styles.rowDetails}>
                <dl>
                  {columns.map((column) => (
                    <div key={column.key}><dt>{columnLabel(column)}</dt><dd>{amount(balances[column.key], unit, !preview && column.key === "adjusted")}</dd></div>
                  ))}
                </dl>
                {onAdjust && <button className="work-button" type="button" onClick={() => onAdjust(id)} aria-label={`Adjust stock: ${name}`}>Adjust Stock</button>}
              </div>
            </details>
          </li>
        ))}
      </ul>
    </div>
  );
}

export function InventoryDialog({ children, onClose, fallbackFocus }: {
  children: ReactNode;
  onClose: () => void;
  fallbackFocus: () => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const opener = useRef<Element | null>(null);
  const headingId = useId();

  useLayoutEffect(() => {
    const element = dialog.current;
    if (!element || element.open) return;
    opener.current = document.activeElement;
    element.showModal();
    heading.current?.focus();
  }, []);

  return (
    <dialog ref={dialog} className={styles.dialog} aria-labelledby={headingId} onClose={() => {
      onClose();
      if (!opener.current?.isConnected) fallbackFocus();
    }}>
      <header className={styles.dialogHeader}>
        <h2 id={headingId} ref={heading} tabIndex={-1}>Stock Adjustment</h2>
        <button className="work-button" type="button" onClick={() => dialog.current?.close()}>Close</button>
      </header>
      {children}
    </dialog>
  );
}
