import { Suspense } from "react";
import { connection } from "next/server";
import Link from "next/link";
import {
  Apple,
  Building2,
  CalendarRange,
  ChartNoAxesCombined,
  ChevronRight,
  ClipboardCheck,
  ShieldCheck,
  UserRound,
  UtensilsCrossed,
} from "lucide-react";

import { PageHeading } from "@/components/page-heading";
import { requireSuperAdmin } from "@/lib/auth/require-super-admin";
import styles from "./more.module.css";

const groups = [
  {
    id: "service-modules",
    title: "Service",
    modules: [
      {
        label: "Monthly Attendance",
        description: "Enter and review meal counts by company.",
        href: "/dashboard/monthly-attendance",
        icon: CalendarRange,
      },
      {
        label: "Daily Operations Check",
        description: "Review missing attendance and stock discrepancies.",
        href: "/dashboard/operations",
        icon: ClipboardCheck,
      },
    ],
  },
  {
    id: "stock-modules",
    title: "Stock & Purchasing",
    modules: [
      {
        label: "Purchases",
        description: "Enter a bill or review purchases.",
        href: "/dashboard/purchases",
        icon: ClipboardCheck,
      },
      {
        label: "Daily Consumption",
        description: "Record ingredients used for each meal.",
        href: "/dashboard/consumption",
        icon: UtensilsCrossed,
      },
      {
        label: "Food Items",
        description: "Set Arabic names, units, and stock alerts.",
        href: "/dashboard/food-items",
        icon: Apple,
      },
    ],
  },
  {
    id: "administration-modules",
    title: "Administration",
    modules: [
      {
        label: "Reports",
        description: "Read attendance, spending, and inventory reports.",
        href: "/dashboard/reports",
        icon: ChartNoAxesCombined,
      },
      {
        label: "Company reports",
        description: "Monthly meals, groups and allocated food costs.",
        href: "/dashboard/reports/companies",
        icon: ChartNoAxesCombined,
      },
      {
        label: "Companies",
        description: "Manage the companies the restaurant serves.",
        href: "/dashboard/companies",
        icon: Building2,
      },
      {
        label: "User Management",
        description: "Manage staff logins and access.",
        href: "/dashboard/users",
        icon: UserRound,
      },
      {
        label: "Corrections & Audit",
        description: "Void incorrect records and review audit history.",
        href: "/dashboard/corrections",
        icon: ShieldCheck,
      },
    ],
  },
];

async function MoreContent() {
  await connection();
  await requireSuperAdmin();

  return (
    <div className={styles.page}>
      <PageHeading title="More" />
      <nav aria-label="Restaurant modules" className={styles.groups}>
        {groups.map(({ id, title, modules }) => (
          <section key={id} aria-labelledby={id} className={styles.group}>
            <h2 id={id}>{title}</h2>
            <ul className="work-panel" role="list">
              {modules.map(({ href, label, description, icon: Icon }) => (
                <li key={href}>
                  <Link href={href} className={styles.link}>
                    <Icon size={20} aria-hidden="true" />
                    <span>
                      <strong>{label}</strong>
                      <span className={styles.description}>{description}</span>
                    </span>
                    <ChevronRight size={18} aria-hidden="true" />
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        ))}
      </nav>
    </div>
  );
}

export default function MorePage() {
  return (
    <Suspense fallback={<p className="work-empty" role="status">Loading modules...</p>}>
      <MoreContent />
    </Suspense>
  );
}
