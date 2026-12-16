"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import {
  Apple, Building2, CalendarRange, ChartNoAxesCombined, ChefHat,
  ClipboardCheck, Ellipsis, LayoutDashboard, Package, ScanLine, Search,
  ShoppingCart, UsersRound, X, type LucideIcon,
} from "lucide-react";

type NavItem = { path: string; label: string; short?: string; icon: LucideIcon };
const home = { path: "", label: "Dashboard", short: "Home", icon: LayoutDashboard };
const monthly = { path: "/monthly-attendance", label: "Monthly attendance", icon: CalendarRange };
const operations = { path: "/operations", label: "Daily checks", icon: ClipboardCheck };
const inventory = { path: "/inventory", label: "Inventory", icon: Package };
const purchases = { path: "/purchases", label: "Purchases", short: "Bills", icon: ShoppingCart };
const usage = { path: "/consumption", label: "Consumption", short: "Usage", icon: ChefHat };
const food = { path: "/food-items", label: "Food items", icon: Apple };
const reports = { path: "/reports", label: "Reports", icon: ChartNoAxesCombined };
const breakdown = { path: "/reports/companies", label: "Company reports", icon: ChartNoAxesCombined };
const companies = { path: "/companies", label: "Companies", icon: Building2 };
const users = { path: "/users", label: "Users", icon: UsersRound };
const audit = { path: "/corrections", label: "Corrections & audit", icon: ScanLine };
const memberHome = { ...home, path: "/member" };
const more = { path: "/more", label: "More", icon: Ellipsis };
const adminTabs = [home, purchases, inventory, usage, more];
const memberTabs = [memberHome, purchases, inventory, usage];

const adminSections = [
  { title: "Service", items: [home, monthly, operations] },
  { title: "Kitchen", items: [inventory, purchases, usage, food] },
  { title: "Administration", items: [reports, breakdown, companies, users, audit] },
];
const memberSections = [
  { title: "Service", items: [memberHome] },
  { title: "Kitchen", items: [inventory, purchases, usage] },
];

function active(pathname: string, item: NavItem) {
  return pathname === "/dashboard" + item.path ||
    (item.path === inventory.path && pathname.startsWith("/dashboard/inventory/"));
}
function links(items: NavItem[], path: string, mobile = false) {
  return items.map(item => {
    const { label, short, icon: Icon } = item;
    const extra = item === more && !adminTabs.some(tab => active(path, tab));
    return (
      <Link key={item.path} href={"/dashboard" + item.path} title={label} aria-label={label}
        aria-current={active(path, item) ? "page" : extra ? "location" : undefined}>
        <Icon size={mobile ? 21 : 19} strokeWidth={1.85} aria-hidden="true" />
        <span>{mobile ? short ?? label : label}</span>
      </Link>
    );
  });
}

export function DashboardSidebarNav({ isAdmin }: { isAdmin: boolean }) {
  const path = usePathname();
  return (
    <nav className="workspace-nav" aria-label="Main navigation">
      {(isAdmin ? adminSections : memberSections).map(({ title, items }) => (
        <section key={title}><h2>{title}</h2><div>{links(items, path)}</div></section>
      ))}
    </nav>
  );
}
export function DashboardTabs({ isAdmin }: { isAdmin: boolean }) {
  const path = usePathname();
  return <nav className="workspace-tabs" aria-label="Mobile navigation">
    {links(isAdmin ? adminTabs : memberTabs, path, true)}
  </nav>;
}

export function QuickFind({ isAdmin, compact = false }: { isAdmin: boolean; compact?: boolean }) {
  const popup = useRef<HTMLDialogElement>(null);
  const [query, setQuery] = useState("");
  const pages = (isAdmin ? adminSections : memberSections).flatMap(section => section.items);
  const results = pages.filter(page => (page.label + " " + page.path).toLowerCase().includes(query.trim().toLowerCase()));
  function open() {
    setQuery("");
    popup.current?.showModal();
    popup.current?.querySelector("input")?.focus();
  }
  useEffect(() => {
    function shortcut(event: KeyboardEvent) {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "k" &&
        compact === window.matchMedia("(width < 64rem)").matches && !document.querySelector("dialog[open]")) {
        event.preventDefault();
        open();
      }
    }
    document.addEventListener("keydown", shortcut);
    return () => document.removeEventListener("keydown", shortcut);
  }, [compact]);
  return <>
    <button className="quick-open" aria-label="Find a page" onClick={open} type="button">
      <Search size={18} aria-hidden="true" />
      {!compact && <><span>Find a page</span><kbd>Ctrl K</kbd></>}
    </button>
    <dialog className="quick-find" aria-label="Find a page" ref={popup}
      onClick={e => { if (e.target === popup.current) popup.current.close(); }}>
      <header><Search size={21} aria-hidden="true" />
        <input type="search" placeholder="Find a page" aria-label="Search pages" value={query}
          onChange={event => setQuery(event.target.value)}
          onKeyDown={event => {
            const first = popup.current?.querySelector("a");
            if (event.key === "Enter") first?.click();
            if (event.key === "ArrowDown") { event.preventDefault(); first?.focus(); }
          }} />
        <button type="button" onClick={() => popup.current?.close()} aria-label="Close search"><X size={20} /></button>
      </header>
      <div>{results.map(({path, label, icon: Icon}) => (
        <Link href={"/dashboard" + path} key={path} onClick={() => popup.current?.close()}
          onKeyDown={event => {
            const link = event.currentTarget;
            if (event.key === "ArrowDown" || event.key === "ArrowUp") {
              event.preventDefault();
              const next = event.key === "ArrowUp" ? link.previousElementSibling : link.nextElementSibling;
              if (next instanceof HTMLElement) next.focus();
              else popup.current?.querySelector("input")?.focus();
            }
          }}><Icon size={19} aria-hidden="true" />{label}</Link>))}
        {!results.length && <p role="status">No matching pages.</p>}
      </div>
    </dialog>
  </>;
}
