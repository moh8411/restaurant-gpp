"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Apple, Building2, CalendarDays, CalendarRange, ChartNoAxesCombined,
  ClipboardCheck, Ellipsis, LayoutDashboard, Package, ShieldCheck,
  ShoppingCart, UtensilsCrossed, type LucideIcon,
} from "lucide-react";

type NavItem = {
  path: string;
  label: string;
  short?: string;
  icon: LucideIcon;
};

const dashboard = "/dashboard";
const purchases = { path: "/purchases", label: "Purchases", icon: ShoppingCart };
const inventory = { path: "/inventory", label: "Inventory", icon: Package };
const consumption = { path: "/consumption", label: "Daily Food Consumption", short: "Usage", icon: UtensilsCrossed };
const overview = { path: "", label: "Dashboard", short: "Home", icon: LayoutDashboard };
const monthly = { path: "/attendance/monthly", label: "Monthly Attendance", icon: CalendarRange };
const reports = { path: "/reports", label: "Reports", icon: ChartNoAxesCombined };
const companies = { path: "/companies", label: "Companies", icon: Building2 };
const users = { path: "/users", label: "Users", icon: ShieldCheck };
const foodItems = { path: "/food-items", label: "Food Items", icon: Apple };
const corrections = { path: "/corrections", label: "Corrections & Audit", icon: ShieldCheck };
const operations = { path: "/operations", label: "Daily Operations Check", icon: ClipboardCheck };
const memberHome = { path: "/member", label: "Dashboard", short: "Home", icon: LayoutDashboard };
const today = { path: "/today-attendance", label: "Today Attendance", short: "Attendance", icon: CalendarDays };
const more = { path: "/more", label: "More", icon: Ellipsis };
const adminTabs = [overview, purchases, inventory, consumption, more];
const memberTabs = [memberHome, purchases, inventory, consumption, today];

const adminSections = [
  { title: "Service", items: [overview, monthly, operations] },
  { title: "Stock & Purchasing", items: [inventory, purchases, consumption, foodItems] },
  { title: "Administration", items: [reports, companies, users, corrections] },
];
const memberSections = [
  { title: "Service", items: [memberHome, today] },
  { title: "Stock & Purchasing", items: [inventory, purchases, consumption] },
];

function isInSection(pathname: string, item: NavItem) {
  const href = dashboard + item.path;
  return pathname === href || (item.path !== "" && pathname.startsWith(href + "/"));
}

function navLinks(items: NavItem[], pathname: string, layout: "rail" | "tabs") {
  return items.map((item) => {
    const { path, label, short, icon: Icon } = item;
    const href = dashboard + path;
    const text = layout === "tabs" ? short ?? label : label;
    const containsPage = isInSection(pathname, item) || (
      path === more.path && pathname.startsWith(dashboard + "/") &&
      !adminTabs.some((tab) => isInSection(pathname, tab))
    );

    return (
      <Link key={href} href={href}
        aria-current={pathname === href ? "page" : containsPage ? "location" : undefined}
        aria-label={label.includes(text) ? undefined : text + ", " + label}>
        <Icon size={18} aria-hidden="true" />
        <span>{text}</span>
      </Link>
    );
  });
}

export function DashboardSidebarNav({ isAdmin }: { isAdmin: boolean }) {
  const pathname = usePathname();
  return (
    <nav className="workspace-nav" aria-label="Main navigation">
      {(isAdmin ? adminSections : memberSections).map(({ title, items }) => (
        <section key={title}>
          <h2>{title}</h2>
          <div>{navLinks(items, pathname, "rail")}</div>
        </section>
      ))}
    </nav>
  );
}

export function DashboardTabs({ isAdmin }: { isAdmin: boolean }) {
  const pathname = usePathname();
  return (
    <nav className="workspace-tabs" aria-label="Mobile navigation">
      {navLinks(isAdmin ? adminTabs : memberTabs, pathname, "tabs")}
    </nav>
  );
}
