
import { Suspense } from "react";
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
    <div className="space-y-6">
      <div>
        <p className="text-sm font-medium text-emerald-700">
          Restaurant GPP
        </p>

        <h1 className="mt-2 text-2xl font-bold text-slate-900 sm:text-3xl">
          {currentModule.title}
        </h1>

        <p className="mt-2 text-sm text-slate-500">
          {currentModule.description}
        </p>
      </div>

      <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
        <div className="flex flex-col items-start gap-4">
          <div className="rounded-xl bg-emerald-50 px-4 py-2 text-sm font-semibold text-emerald-800">
            Coming Soon
          </div>

          <h2 className="text-xl font-bold text-slate-900">
            {currentModule.title}
          </h2>

          <p className="text-sm leading-6 text-slate-500">
            This module will be developed in the
            upcoming Restaurant GPP steps.
          </p>

          <Link
            href="/dashboard"
            className="inline-flex items-center rounded-xl bg-emerald-700 px-5 py-3 text-sm font-semibold text-white transition-colors hover:bg-emerald-800"
          >
            Back to Dashboard
          </Link>
        </div>
      </div>
    </div>
  );
}

// Static fallback displayed while params are resolved.
function ModuleLoading() {
  return (
    <div className="space-y-4">
      <div className="h-8 w-56 animate-pulse rounded-lg bg-slate-200" />

      <div className="h-4 w-80 max-w-full animate-pulse rounded-lg bg-slate-100" />

      <div className="h-48 animate-pulse rounded-2xl border border-slate-200 bg-white" />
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
