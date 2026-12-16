"use client";

import { useEffect, useRef, useState, useTransition, type KeyboardEvent } from "react";
import { saveMonthlyRange, type BatchEdit } from "./actions";
import { shiftCalendarDay } from "@/lib/calendar-date";
import type { AttendanceMonthView } from "./month-data";

type Row = AttendanceMonthView["rows"][number];
type Column = AttendanceMonthView["columns"][number];
type Edit = { value: string; original: string };
type Drafts = Record<string, Edit>;
type Change = [Row, number, string];
export function fieldName(col: Column) {
  return "count:" + col.companyId + ":" + col.groupId;
}
function cell(row: Row, col: Column) {
  return row.id + "/" + fieldName(col);
}
const empty = (v: number | null) => (v === null ? "" : String(v));
const valid = (v: string) => v === "" || (/^\d{1,7}$/.test(v) && Number(v) <= 1000000);

export function useGrid(view: AttendanceMonthView, previousRows: Row[], storageKey: string, locked: boolean) {
  const { rows, columns } = view;
  const [edits, setEdits] = useState<Drafts>({});
  const latest = useRef<Drafts>({});
  const [history, setHistory] = useState<Drafts[]>([]);
  const [ready, setReady] = useState(false);
  const [local, setLocal] = useState(true);
  const [note, setNote] = useState("");
  const [writing, setWriting] = useState<string[]>([]);
  const [batch, startBatch] = useTransition();
  const busy = writing.length > 0 || batch;
  const disabled = !ready || locked || batch;
  useEffect(() => {
    // Load only after hydration and never share drafts across accounts.
    const frame = requestAnimationFrame(() => {
      try {
        const raw = localStorage.getItem(storageKey);
        if (raw) {
          const { time, drafts } = JSON.parse(raw);
          if (Date.now() - time < 86400000) {
            const restored: Drafts = {};
            for (const [k, edit] of Object.entries(drafts as Drafts)) {
              if (typeof edit?.value === "string" && valid(edit.value) && typeof edit.original === "string")
                restored[k] = edit;
            }
            latest.current = restored;
            setEdits(restored);
          } else localStorage.removeItem(storageKey);
        }
      } catch {
        setLocal(false);
      }
      setReady(true);
    });
    return () => cancelAnimationFrame(frame);
  }, [storageKey]);

  function persist(next: Drafts) {
    latest.current = next;
    setEdits(next);
    try {
      if (Object.keys(next).length)
        localStorage.setItem(storageKey, JSON.stringify({ time: Date.now(), drafts: next }));
      else localStorage.removeItem(storageKey);
      setLocal(true);
    } catch {
      setLocal(false);
    }
  }
  function draft(row: Row, i: number) {
    const edit = edits[cell(row, columns[i])];
    return edit && edit.original === empty(row.values[i]) ? edit.value : undefined;
  }
  function rowDrafts(row: Row) {
    const fields: Record<string, string> = {};
    columns.forEach((col, i) => {
      const v = draft(row, i);
      if (v !== undefined) fields[fieldName(col)] = v;
    });
    return fields;
  }
  const cells = rows.flatMap((row) =>
    columns.map((col, i) => ({ key: cell(row, col), original: empty(row.values[i]) })),
  );
  const edited = cells.filter(({ key, original }) => edits[key]?.original === original).length;
  const stale = cells.filter(({ key, original }) => edits[key] && edits[key].original !== original).length;
  const editedRows = new Set(
    cells
      .filter(({ key, original }) => edits[key]?.original === original)
      .map(({ key }) => key.split("/")[0]),
  ).size;
  function saveRange() {
    if (busy || disabled || stale || !edited) return;
    const changes: BatchEdit[] = [];
    for (const row of rows)
      for (const [i, col] of columns.entries()) {
        const value = draft(row, i);
        if (value === undefined) continue;
        if (value === "") return setNote("Enter a count or undo the cleared cell before saving.");
        changes.push({
          date: row.date,
          meal: row.meal,
          company: col.companyId,
          group: col.groupId,
          value,
          original: empty(row.values[i]),
        });
      }
    if (
      !window.confirm(
        "Save " +
          changes.length +
          " counts across " +
          editedRows +
          " filtered rows? This updates the register.",
      )
    )
      return;
    startBatch(async () => {
      try {
        const result = await saveMonthlyRange(changes);
        if (result.success) {
          const next = { ...latest.current };
          for (const { key } of cells) delete next[key];
          persist(next);
          setHistory([]);
        }
        setNote(result.message);
      } catch {
        setNote("Could not confirm the save. Refresh and check the register.");
      }
    });
  }
  function change(changes: Change[], message = "") {
    if (disabled || !changes.length) return;
    if (changes.some(([r]) => writing.includes(r.id))) return setNote("Wait for the row to finish saving.");
    if (changes.some(([, , value]) => !valid(value)))
      return setNote("Use whole counts from 0 to 1,000,000. Nothing changed.");
    const next = { ...edits };
    for (const [row, i, value] of changes) {
      const original = empty(row.values[i]);
      const key = cell(row, columns[i]);
      if (original === value) delete next[key];
      else next[key] = { value, original };
    }
    setHistory((h) => [...h.slice(-39), edits]);
    persist(next);
    setNote(message);
  }
  function undo() {
    if (!history.length || busy || disabled) return;
    persist(history[history.length - 1]);
    setHistory(history.slice(0, -1));
    setNote("Undone.");
  }
  function clear(all = false) {
    if (busy || !ready) return;
    const next = { ...edits };
    for (const { key } of cells) delete next[key];
    setHistory((h) => [...h.slice(-39), edits]);
    persist(all ? {} : next);
    setNote(all ? "Month drafts cleared." : "Visible drafts cleared.");
  }
  function paste(row: Row, col: number, text: string) {
    if (text.length > 500000) return setNote("Paste a smaller range.");
    const matrix = text
      .replace(/\r\n?/g, "\n")
      .replace(/\n+$/, "")
      .split("\n")
      .map((line) => line.split("\t"));
    const start = rows.indexOf(row);
    if (start + matrix.length > rows.length || matrix.some((line) => col + line.length > columns.length))
      return setNote("The range exceeds the visible register. Nothing pasted.");
    const changes: Change[] = [];
    matrix.forEach((line, y) =>
      line.forEach((value, x) => {
        const normalized = value.trim().replace(/[٠-٩]/g, (n) => String(n.charCodeAt(0) - 1632));
        if (normalized) changes.push([rows[start + y], col + x, normalized]);
      }),
    );
    if (!changes.length) return setNote("No counts to paste.");
    change(changes, "Pasted " + changes.length + " counts into visible rows. Blank cells skipped.");
  }
  function copyDay(day: string) {
    const date = shiftCalendarDay(day, -1);
    const changes: Change[] = [];
    for (const row of rows.filter((r) => r.date === day)) {
      const prior = previousRows.find((r) => r.date === date && r.meal === row.meal);
      prior?.values.forEach((v, i) => {
        if (v !== null && row.values[i] === null && draft(row, i) === undefined)
          changes.push([row, i, String(v)]);
      });
    }
    if (!changes.length) return setNote("No empty cells with saved counts from the previous day.");
    change(changes, "Filled " + changes.length + " empty cells for " + day + " from " + date + ".");
  }
  function keys(e: KeyboardEvent<HTMLInputElement>, row: Row, col: number, select: (id: string) => void) {
    if (e.nativeEvent.isComposing) return;
    if (e.ctrlKey || e.metaKey) {
      if (e.key.toLowerCase() === "z") {
        e.preventDefault();
        undo();
      }
      return;
    }
    const moves: Record<string, number[]> = {
      ArrowUp: [-1, 0],
      ArrowDown: [1, 0],
      ArrowLeft: [0, -1],
      ArrowRight: [0, 1],
      Enter: [e.shiftKey ? -1 : 1, 0],
    };
    const dir = moves[e.key];
    if (!dir) return;
    e.preventDefault();
    const target = rows[rows.indexOf(row) + dir[0]];
    const next = col + dir[1];
    if (!target || !columns[next]) return;
    select(target.id);
    requestAnimationFrame(() => {
      const input = document
        .getElementById(target.id)
        ?.querySelectorAll<HTMLInputElement>("input[data-grid]")[next];
      input?.focus({ preventScroll: true });
      input?.select();
      input?.scrollIntoView({ block: "nearest", inline: "nearest" });
    });
  }
  function saving(id: string) {
    setWriting((w) => [...w, id]);
  }
  function finish(id: string, success: boolean) {
    setWriting((w) => w.filter((key) => key !== id));
    if (!success) return;
    // Re-read the most recent drafts if another row was edited during the request.
    const next = { ...latest.current };
    for (const col of columns) delete next[id + "/" + fieldName(col)];
    persist(next);
    setHistory([]);
    setNote("");
  }
  return {
    change,
    undo,
    clear,
    saveRange,
    editedRows,
    batch,
    copyDay,
    keys,
    paste,
    saving,
    finish,
    rowDrafts,
    note,
    edited,
    stale,
    local,
    disabled,
    canUndo: !!history.length && !busy && !disabled,
    busy,
    total: Object.keys(edits).length,
  };
}
