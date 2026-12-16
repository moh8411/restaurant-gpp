"use client";

import Link from "next/link";
import { useActionState, useEffect, useRef, useState, useSyncExternalStore } from "react";
import { ChevronLeft, ChevronRight, Download, Save } from "lucide-react";

import { ActionFeedback } from "@/components/action-feedback";
import { PageHeading, SummaryStrip } from "@/components/page-heading";

import { saveMonthlyMealRow, type SaveMealRowState } from "./actions";
import {
  attendanceQuery, attendanceStatuses, mealLabels, meals, monthlyAttendanceHref, monthlyAttendancePath, statusLabels,
} from "./attendance-rules";
import type { AttendanceMonthView } from "./month-data";
import styles from "./monthly-attendance.module.css";

type MealRow = AttendanceMonthView["rows"][number];
const initialState: SaveMealRowState = { success: false, message: "" };
const registerId = "attendance-register";
const shortDay = new Intl.DateTimeFormat("en-GB", { day:"numeric", month:"short", timeZone:"UTC" });
const dayFormat = new Intl.DateTimeFormat("en-US", {
  weekday: "short", month: "short", day: "numeric", year: "numeric", timeZone: "UTC",
});

function dateLabel(date: string) {
  return dayFormat.format(new Date(date + "T12:00:00Z"));
}

function subscribeToHash(onChange: () => void) {
  window.addEventListener("hashchange", onChange);
  return () => window.removeEventListener("hashchange", onChange);
}

function scrollToRow(id: string) {
  const row = document.getElementById(id);
  const dayHeader = row?.closest("tbody")?.firstElementChild;
  const region = row?.closest<HTMLElement>("div[role=region]");
  if (region && window.matchMedia("(min-width: 48rem)").matches && dayHeader) {
    const top = dayHeader.getBoundingClientRect().top - region.getBoundingClientRect().top;
    region.scrollTop += top - (region.querySelector("thead")?.offsetHeight ?? 0);
    document.getElementById(registerId)?.scrollIntoView({block: "nearest"});
    return;
  }
  (dayHeader ?? row)?.scrollIntoView({ block: "start", inline: "nearest" });
}

function MealRowForm({ row, columns, selected, targeted, onSaved }: {
  row: MealRow;
  columns: AttendanceMonthView["columns"];
  selected: boolean;
  targeted: boolean;
  onSaved: (id: string) => void;
}) {
  const [drafts, setDrafts] = useState<Record<string, string>>({});
  const [state, action, pending] = useActionState(async (previous: SaveMealRowState, formData: FormData) => {
    const saved = await saveMonthlyMealRow(previous, formData);
    if (saved.success) {
      setDrafts({});
      onSaved(row.id);
    }
    return saved;
  }, initialState);
  const dirty = Object.keys(drafts).length > 0;
  const formId = "row-form-" + row.id;
  const date = dateLabel(row.date);
  const meal = mealLabels[row.meal];

  return (
    <tr id={row.id} role="row" className={styles.row} data-selected={selected ? "true" : undefined}
      data-targeted={targeted ? "true" : undefined}>
      <th scope="row" role="rowheader" className={styles.meal}><span>{meal}</span></th>
      {columns.map(({ companyId, companyName, groupId, groupName }, index) => {
        const field = `count:${companyId}:${groupId}`;
        const saved = row.values[index];
        const original = saved === null ? "" : String(saved);
        const value = drafts[field] ?? original;
        return (
          <td role="cell" className={styles.count} key={field}>
            <label className={styles.countField}>
              <span className={styles.countLabel}>
                <bdi>{companyName}</bdi>
                <strong><bdi>{groupName}</bdi></strong>
              </span>
              <input form={formId} name={field in drafts ? field : undefined}
                aria-label={`${companyName}, ${groupName}, ${date}, ${meal}`}
                type="number" inputMode="numeric" min={0} max={1000000} step={1}
                required={saved !== null} disabled={pending} value={value} placeholder="—"
                data-edited={field in drafts ? "true" : undefined}
                onChange={(event) => {
                  const next = event.currentTarget.value;
                  setDrafts((current) => {
                    const updated = { ...current };
                    if (next === original) delete updated[field];
                    else updated[field] = next;
                    return updated;
                  });
                }} />
            </label>
          </td>
        );
      })}
      <td role="cell" className={styles.status}>
        <span className={styles.statusBadge} data-status={dirty ? "draft" : row.status}>
          {dirty ? "Edited" : statusLabels[row.status]}</span>
      </td>
      <td role="cell" className={styles.actions}>
        <form id={formId} action={action} aria-busy={pending}>
          <input type="hidden" name="attendance_date" value={row.date} />
          <input type="hidden" name="meal" value={row.meal} />
          <button type="submit" className="work-button work-primary"
            disabled={pending || !Object.values(drafts).some((value) => value !== "")}>
            <Save size={16} aria-hidden="true" /> {pending ? "Saving…" : "Save row"}
          </button>
          <ActionFeedback message={state.success && dirty ? "" : state.message} success={state.success} />
        </form>
      </td>
    </tr>
  );
}

export default function MonthlyMealAttendance({ month, monthLabel, today, previous, next, view }: {
  month: string;
  monthLabel: string;
  today: string;
  previous?: string;
  next?: string;
  view: AttendanceMonthView;
}) {
  const { companyOptions, companies, columns, filters, rows, totals } = view;
  const scroller = useRef<HTMLDivElement>(null);
  const [edges, setEdges] = useState({ left: false, right: false });
  useEffect(() => {
    const region = scroller.current;
    if (!region) return;
    const measure = () => {
      const left = region.scrollLeft > 1;
      const right = region.scrollWidth - region.clientWidth - region.scrollLeft > 1;
      setEdges(old => old.left === left && old.right === right ? old : { left, right });
    };
    const observer = new ResizeObserver(measure);
    observer.observe(region);
    if (region.firstElementChild) observer.observe(region.firstElementChild);
    region.addEventListener("scroll", measure, { passive: true });
    return () => {
      observer.disconnect();
      region.removeEventListener("scroll", measure);
    };
  }, [rows.length, columns.length]);

  function moveColumns(direction: number) {
    const region = scroller.current;
    if (!region) return;
    const step = Math.max(160, region.clientWidth - 360);
    region.scrollBy({
      left: direction * step,
      behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth",
    });
  }

  const [selectedId, setSelectedId] = useState("");
  const [savedId, setSavedId] = useState("");
  const targetId = useSyncExternalStore(subscribeToHash, () => window.location.hash.slice(1), () => "");
  const targetExists = rows.some(({ id }) => id === targetId);
  const scrollTarget = targetExists || targetId === registerId ? targetId : "";
  const todayRow = rows.find(({ date }) => date === today);
  const selectedRow = rows.find(({ id }) => id === selectedId)
    ?? (targetExists ? rows.find(({ id }) => id === targetId) : undefined)
    ?? todayRow ?? rows[0];
  const selectedIndex = rows.findIndex(row => row.id === selectedRow?.id);
  const rowsByDay = new Map<string, MealRow[]>();
  for (const row of rows) {
    const day = rowsByDay.get(row.date);
    if (day) day.push(row);
    else rowsByDay.set(row.date, [row]);
  }

  useEffect(() => {
    if (!scrollTarget) return;
    const frame = requestAnimationFrame(() => scrollToRow(scrollTarget));
    return () => cancelAnimationFrame(frame);
  }, [scrollTarget]);

  function selectMeal(id: string) {
    setSelectedId(id);
    if (window.matchMedia("(min-width: 48rem)").matches) {
      requestAnimationFrame(() => scrollToRow(id));
    }
  }

  const query = attendanceQuery(month, filters);
  const filtered = Boolean(filters.company || filters.meal || filters.status);

  return (
    <div className="operations-page attendance-page">
      <PageHeading title="Monthly Meal Attendance" description={<time dateTime={month}>{monthLabel}</time>} actions={
        <>
          <nav className={styles.monthNav} aria-label="Attendance months">
            {previous && <Link href={`${monthlyAttendancePath}?${attendanceQuery(previous, filters)}`} className="work-button" aria-label="Previous month">
              <ChevronLeft size={16} aria-hidden="true" /> Previous
            </Link>}
            {next && <Link href={`${monthlyAttendancePath}?${attendanceQuery(next, filters)}`} className="work-button" aria-label="Next month">
              Next <ChevronRight size={16} aria-hidden="true" />
            </Link>}
          </nav>
          {todayRow ? <button type="button" className="work-button" onClick={() => {
            setSelectedId(todayRow.id);
            requestAnimationFrame(() => scrollToRow(todayRow.id));
          }}>Go to Today</button> : <Link className="work-button" href={monthlyAttendanceHref(today, filters.meal)}>Go to Today</Link>}
          <a href={`${monthlyAttendancePath}/export?${query}`} className="work-button work-primary">
            <Download size={16} aria-hidden="true" /> Export Excel
          </a>
        </>
      } />

      <form key={query} action={`${monthlyAttendancePath}#${registerId}`} method="get" className={`work-panel ${styles.filters}`} aria-label="Attendance filters">
        <input type="hidden" name="month" value={month} />
        <div className={styles.filterField}>
          <label htmlFor="attendance-company">Company</label>
          <select id="attendance-company" name="company" defaultValue={filters.company ?? ""}>
            <option value="">All companies</option>
            {companyOptions.map(({ id, name }) => <option key={id} value={id}>{name}</option>)}
          </select>
        </div>
        <div className={styles.filterField}>
          <label htmlFor="attendance-meal">Meal</label>
          <select id="attendance-meal" name="meal" defaultValue={filters.meal ?? ""}>
            <option value="">All meals</option>
            {meals.map((meal) => <option key={meal} value={meal}>{mealLabels[meal]}</option>)}
          </select>
        </div>
        <div className={styles.filterField}>
          <label htmlFor="attendance-status">Status</label>
          <select id="attendance-status" name="status" defaultValue={filters.status ?? ""}>
            <option value="">All statuses</option>
            {attendanceStatuses.map((status) => <option key={status} value={status}>{statusLabels[status]}</option>)}
          </select>
        </div>
        <div className={styles.filterActions}>
          <button type="submit" className="work-button">Apply Filters</button>
          {filtered && <Link className="ledger-link" href={`${monthlyAttendancePath}?${attendanceQuery(month)}`}>Clear Filters</Link>}
        </div>
      </form>

      {companies.length > 0 && <SummaryStrip items={attendanceStatuses.map((status) => ({
        label: statusLabels[status], value: totals[status],
      }))} />}

      {savedId && !rows.some(({ id }) => id === savedId) &&
        <ActionFeedback message="Meal row saved successfully." success />}

      {selectedRow ? (
        <section id={registerId} className={`work-panel ${styles.register}`} aria-label="Attendance register">
          <div className={styles.registerHeader}>
            <div>
              <p id="attendance-count-help">A dash means no count was saved. Enter 0 for zero attendance.</p>
              {(edges.left || edges.right) && <div className={styles.columnNav}>
                <button type="button" className="work-button" aria-label="Scroll columns left" disabled={!edges.left}
                  onClick={() => moveColumns(-1)}><ChevronLeft size={16} /></button>
                <span>{companies.length} {companies.length === 1 ? "company" : "companies"} · {columns.length} groups</span>
                <button type="button" className="work-button" aria-label="Scroll columns right" disabled={!edges.right}
                  onClick={() => moveColumns(1)}><ChevronRight size={16} /></button>
              </div>}
            </div>
            <div className={styles.rowPicker}>
              <label htmlFor="attendance-row">Jump to meal</label>
              <div className={styles.rowStepper}>
                <button type="button" className="work-button" aria-label="Previous meal" disabled={selectedIndex <= 0}
                  onClick={() => selectMeal(rows[selectedIndex - 1].id)}><ChevronLeft size={18} /></button>
                <select id="attendance-row" value={selectedRow.id} onChange={(event) => selectMeal(event.currentTarget.value)}>
                  {rows.map((row) => <option key={row.id} value={row.id}>
                  {shortDay.format(new Date(row.date + "T12:00:00Z"))} · {mealLabels[row.meal]} · {statusLabels[row.status]}
                  </option>)}
                </select>
                <button type="button" className="work-button" aria-label="Next meal" disabled={selectedIndex >= rows.length - 1}
                  onClick={() => selectMeal(rows[selectedIndex + 1].id)}><ChevronRight size={18} /></button>
              </div>
            </div>
          </div>

          <div ref={scroller} className={styles.tableScroll} tabIndex={0} role="region" aria-label="Meal attendance counts">
            <table role="table" className={styles.table} aria-describedby="attendance-count-help">
              <caption className="sr-only">Meal attendance for {monthLabel}</caption>
              <colgroup span={1} />
              {companies.map(({ id, groups }) => <colgroup key={id} span={groups.length} />)}
              <colgroup span={2} />
              <thead role="rowgroup">
                <tr role="row">
                  <th scope="col" rowSpan={2}>Meal</th>
                  {companies.map(({ id, name, groups }) =>
                    <th key={id} scope="colgroup" colSpan={groups.length}><bdi>{name}</bdi></th>)}
                  <th scope="col" rowSpan={2}>Status</th>
                  <th scope="col" rowSpan={2}>Action</th>
                </tr>
                <tr role="row">
                  {columns.map((column) => <th key={column.companyId + ":" + column.groupId} scope="col"><bdi>{column.groupName}</bdi></th>)}
                </tr>
              </thead>
              {Array.from(rowsByDay, ([date, dayRows]) => (
                <tbody key={date} role="rowgroup" className={styles.dayGroup}
                  data-selected={date === selectedRow.date ? "true" : undefined}>
                  <tr role="row" className={styles.dayHeader}>
                    <th scope="rowgroup" colSpan={columns.length + 3}>
                      <time dateTime={date} className={styles.dayDate}>{dateLabel(date)}</time>
                    </th>
                  </tr>
                  {dayRows.map((row) => <MealRowForm row={row} key={row.id} columns={columns}
                    selected={row.id === selectedRow.id} targeted={row.id === (selectedId || targetId)} onSaved={setSavedId} />)}
                </tbody>
              ))}
            </table>
          </div>
        </section>
      ) : (
        <p id={registerId} className="work-panel p-4">{companies.length ? "No meal rows match these filters." : "No active attendance groups are configured."}</p>
      )}
    </div>
  );
}
