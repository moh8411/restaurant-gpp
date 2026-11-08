
"use client";

import { logout } from "@/app/login/actions";

import { Suspense, type ReactNode } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";

import {
 ClipboardCheck,
  UtensilsCrossed,
  Apple,
  Building2,
  ChartNoAxesCombined,
  ChefHat,
  ClipboardList,
  LayoutDashboard,
  MoreHorizontal,
  Package,
  ShoppingCart,
  ShieldCheck,
  type LucideIcon,
} from "lucide-react";

type NavItem = {
  label: string;
  href: string;
  icon: LucideIcon;
};

const navigation: NavItem[] = [
  {
    label: "Dashboard",
    href: "/dashboard",
    icon: LayoutDashboard,
  },
  {
    label: "Attendance",
    href: "/dashboard/attendance",
    icon: ClipboardList,
  },
  {
    label: "Purchases",
    href: "/dashboard/purchases",
    icon: ShoppingCart,
  },
  {
    label: "Inventory",
    href: "/dashboard/inventory",
    icon: Package,
  },
  {
  label: "Daily Food Consumption",
  href: "/dashboard/consumption",
  icon: UtensilsCrossed,
},
  {
    label: "Reports",
    href: "/dashboard/reports",
    icon: ChartNoAxesCombined,
  },
  {
    label: "Companies",
    href: "/dashboard/companies",
    icon: Building2,
  },
  {
    label: "Users",
    href: "/dashboard/users",
    icon: ShieldCheck,
  },
  {
  label: "Food Items",
  href: "/dashboard/food-items",
  icon: Apple,
},

{
  label: "Corrections & Audit",
  href: "/dashboard/corrections",
  icon: ShieldCheck,
},

{
  label: "Daily Operations Check",
  href: "/dashboard/operations",
  icon: ClipboardCheck,
},

];

const mobileNavigation: NavItem[] = [
  {
    label: "Home",
    href: "/dashboard",
    icon: LayoutDashboard,
  },
  navigation[1],
  navigation[2],
  navigation[3],
  {
  label: "Corrections & Audit",
  href: "/dashboard/corrections",
  icon: ShieldCheck,
  },
    {
    label: "Companies",
    href: "/dashboard/companies",
    icon: Building2,
  },
  
{
  label: "Consumption",
  href: "/dashboard/consumption",
  icon: UtensilsCrossed,
},
  {
    label: "Reports",
    href: "/dashboard/reports",
    icon: ChartNoAxesCombined,
  },
    {
    label: "Users",
    href: "/dashboard/users",
    icon: ShieldCheck,
  },

];

function isActive(pathname: string, href: string) {
  return (
    pathname === href ||
    (href !== "/dashboard" &&
      pathname.startsWith(`${href}/`))
  );
}

// Renders navigation links without reading URL data.
function NavLinks({
  items,
  pathname,
  mobile = false,
}: {
  items: NavItem[];
  pathname?: string;
  mobile?: boolean;
}) {
  return (
    <>
      {items.map(({ label, href, icon: Icon }) => {
        const active = pathname
          ? isActive(pathname, href)
          : false;

        if (mobile) {
          return (
            <Link
              key={href}
              href={href}
              aria-current={active ? "page" : undefined}
              className={`flex min-h-16 flex-col
                items-center justify-center gap-1
                rounded-xl text-[10px] font-semibold
                ${active
                  ? "text-emerald-800"
                  : "text-slate-500"
                }`}
            >
              <Icon
                size={21}
                strokeWidth={active ? 2.5 : 2}
              />
              <span>{label}</span>
            </Link>
          );
        }

        return (
          <Link
            key={href}
            href={href}
            aria-current={active ? "page" : undefined}
            className={`flex items-center gap-3
              rounded-xl px-3 py-3 text-sm
              font-medium transition-colors
              ${active
                ? "bg-emerald-50 text-emerald-800"
                : "text-slate-600 hover:bg-slate-50 hover:text-emerald-900"
              }`}
          >
            <Icon size={19} />
            {label}
          </Link>
        );
      })}
    </>
  );
}

// Only this component reads the current pathname.
function ActiveNavLinks({
  items,
  mobile = false,
}: {
  items: NavItem[];
  mobile?: boolean;
}) {
  const pathname = usePathname();

  return (
    <NavLinks
      items={items}
      pathname={pathname}
      mobile={mobile}
    />
  );
}


export function DashboardShell({
  children,
  username,
  role,
}: {
  children: ReactNode;
  username: string;
  role: "super_admin" | "member";
}) {
  const isAdmin = role === "super_admin";



const sidebarItems = isAdmin
  ? navigation
  : navigation.filter((item) =>
      [
        "/dashboard/purchases",
        "/dashboard/inventory",
        "/dashboard/consumption",
      ].includes(item.href)
    );



  const bottomItems = isAdmin
    ? mobileNavigation
    : sidebarItems;

  const homeHref = isAdmin
    ? "/dashboard"
    : "/dashboard/purchases";

  return (

    <div className="min-h-screen lg:flex">
      {/* Desktop sidebar */}
      <aside
        className="hidden w-64 shrink-0 flex-col
          border-r border-emerald-100 bg-white
          px-4 py-6 lg:flex"
      >
        <Link
          href={homeHref}
          className="flex items-center gap-3 px-3"
        >
          <span className="rounded-xl bg-emerald-800 p-2.5 text-white">
            <ChefHat size={25} />
          </span>

          <div>
            <div className="text-lg font-bold text-emerald-950">
              Restaurant GPP
            </div>
            <div className="text-xs text-slate-500">
              Management System
            </div>
          </div>
        </Link>

        <div
          className="mt-9 px-3 text-xs font-semibold
            uppercase tracking-widest text-slate-400"
        >
          Workspace
        </div>

        <nav
          className="mt-3 space-y-1"
          aria-label="Main navigation"
        >

          <Suspense
            fallback={<NavLinks items={sidebarItems} />}
          >
            <ActiveNavLinks items={sidebarItems} />
          </Suspense>

        </nav>

        <div className="mt-auto rounded-2xl bg-emerald-50 p-4">
          <p className="text-sm font-bold text-emerald-950">

            {username}

          </p>
          <p className="mt-1 text-xs text-emerald-700">
            Authentication and permissions will be
            added in a later step.
          </p>
        </div>
      </aside>

      {/* Main content */}
      <div className="min-w-0 flex-1">
        <header
          className="sticky top-0 z-20 flex h-16
            items-center justify-between border-b
            border-emerald-100 bg-white/95 px-4
            backdrop-blur sm:px-6 lg:h-20 lg:px-8"
        >
          <Link
            href={homeHref}
            className="flex items-center gap-2 font-bold text-emerald-900 lg:hidden"
          >
            <ChefHat size={23} />
            Restaurant GPP
          </Link>

          <div className="hidden lg:block">
            <p className="text-sm text-slate-500">
              Restaurant Management
            </p>
            <p className="text-sm font-semibold text-emerald-900">
              Welcome to your workspace
            </p>
          </div>


          <div className="flex items-center gap-2">
            <span className="rounded-full border border-emerald-100 bg-emerald-50 px-3 py-2 text-xs font-semibold text-emerald-800">
              Super Admin
            </span>

            <form action={logout}>
              <button
                type="submit"
                className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-600 transition hover:border-red-200 hover:bg-red-50 hover:text-red-700"
              >
                Sign Out
              </button>
            </form>
          </div>

        </header>

        <main
          className="mx-auto max-w-7xl px-4
            pb-28 pt-6 sm:px-6 lg:px-8
            lg:pb-12 lg:pt-8"
        >
          {children}
        </main>
      </div>

      {/* Mobile bottom navigation */}

      <nav
        aria-label="Mobile navigation"
        className={`fixed inset-x-0 bottom-0 z-30 grid border-t
    border-emerald-100 bg-white px-1
    pb-[env(safe-area-inset-bottom)]
    shadow-[0_-4px_16px_rgba(16,70,40,0.04)]
    lg:hidden
    ${isAdmin ? "grid-cols-5" : "grid-cols-3"}`}
      >
        <Suspense
          fallback={
            <NavLinks
              items={bottomItems}
              mobile
            />
          }
        >
          <ActiveNavLinks
            items={bottomItems}
            mobile
          />
        </Suspense>
      </nav>

    </div>
  );
}
