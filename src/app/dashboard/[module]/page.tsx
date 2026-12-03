
import { Suspense } from "react";
import { PageHeading } from "@/components/page-heading";
import Link from "next/link";
import { notFound } from "next/navigation";

type PageProps = {
  params: Promise<{
    module: string;
  }>;
};

const modules = {
  attendance: {
    title: "Meal Attendance",
    description:
      "Record breakfast, lunch, and dinner attendance for each company and nationality.",
  },
  purchases: {
    title: "Purchases",
    description:
      "Manage food purchase bills, quantities, prices, and currencies.",
  },
  inventory: {
    title: "Inventory",
    description:
      "Monitor food stock, quantities, and daily consumption.",
  },
  reports: {
    title: "Reports",
    description:
      "View restaurant attendance, spending, and inventory reports.",
  },
  companies: {
    title: "Companies",
    description:
      "Manage companies and their associated workers.",
  },
  users: {
    title: "User Management",
    description:
      "Manage Super Admin and Member accounts.",
  },
} as const;

// This component reads the dynamic URL parameter.
async function ModuleContent({ params }: PageProps) {
  const { module } = await params;

  const currentModule =
    modules[module as keyof typeof modules];

  if (!currentModule) {
    notFound();
  }

  return (
    <div className="operations-page">
      <PageHeading title={currentModule.title} description={currentModule.description} />
      <section className="work-panel work-empty">
        <h2 className="font-bold">Coming Soon</h2>
        <p>This module is being developed for Restaurant GPP.</p>
        <Link href="/dashboard" className="work-button work-primary">Back to Dashboard</Link>
      </section>
    </div>
  );
}

// Static fallback displayed while params are resolved.
function ModuleLoading() {
  return (
    <div className="space-y-4">
      <div className="h-8 w-56 rounded-lg bg-slate-200" />

      <div className="h-4 w-80 max-w-full rounded-lg bg-slate-100" />

      <div className="h-48 rounded-2xl border border-slate-200 bg-white" />
    </div>
  );
}

// The page itself does not await runtime data.
export default function ModulePage({
  params,
}: PageProps) {
  return (
    <Suspense fallback={<ModuleLoading />}>
      <ModuleContent params={params} />
    </Suspense>
  );
}
