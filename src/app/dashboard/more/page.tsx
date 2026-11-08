
import { Suspense } from "react";
import { connection } from "next/server";
import Link from "next/link";

import {
  ClipboardCheck,
  UtensilsCrossed,
  Apple,
  Building2,
  ChartNoAxesCombined,
  ChevronRight,
  ShieldCheck,
} from "lucide-react";

import { requireSuperAdmin } from "@/lib/auth/require-super-admin";

const modules = [
  {
    label: "Food Items",
    description: "Arabic names, units, and stock alerts",
    href: "/dashboard/food-items",
    icon: Apple,
  },
  {
    label: "Companies",
    description: "Manage restaurant customers",
    href: "/dashboard/companies",
    icon: Building2,
  },
  {
    label: "Reports",
    description: "Attendance, spending, and inventory",
    href: "/dashboard/reports",
    icon: ChartNoAxesCombined,
  },
  {
    label: "User Management",
    description: "Manage staff accounts",
    href: "/dashboard/users",
    icon: ShieldCheck,
  },
  
{
  label: "Daily Consumption",
  description: "Record food used for breakfast, lunch, and dinner",
  href: "/dashboard/consumption",
  icon: UtensilsCrossed,
},
{
  label: "Corrections & Audit",
  description:
    "Void incorrect purchases or consumption and review audit history",
  href: "/dashboard/corrections",
  icon: ShieldCheck,
},

{
  label: "Daily Operations Check",
  description:
    "Review missing attendance and inventory discrepancies",
  href: "/dashboard/operations",
  icon: ClipboardCheck,
},

];

async function MoreContent() {
  await connection();
  await requireSuperAdmin();

  return (
    <div className="space-y-6">
      <div>
        <p className="text-sm font-semibold text-emerald-700">
          Administration
        </p>

        <h1 className="mt-1 text-2xl font-bold text-slate-900">
          More
        </h1>

        <p className="mt-2 text-sm text-slate-500">
          Restaurant GPP administration modules.
        </p>
      </div>

      <div className="space-y-3">
        {modules.map((module) => {
          const Icon = module.icon;

          return (
            <Link
              key={module.href}
              href={module.href}
              className="flex items-center gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm transition hover:border-emerald-200"
            >
              <div className="rounded-xl bg-emerald-50 p-3 text-emerald-700">
                <Icon size={22} />
              </div>

              <div className="min-w-0 flex-1">
                <h2 className="font-bold text-slate-900">
                  {module.label}
                </h2>

                <p className="mt-1 text-xs text-slate-500">
                  {module.description}
                </p>
              </div>

              <ChevronRight
                size={19}
                className="shrink-0 text-slate-400"
              />
            </Link>
          );
        })}
      </div>
    </div>
  );
}

export default function MorePage() {
  return (
    <Suspense
      fallback={
        <div className="p-5 text-sm text-slate-500">
          Loading modules...
        </div>
      }
    >
      <MoreContent />
    </Suspense>
  );
}
