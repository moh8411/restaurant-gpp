
"use client";

import { useActionState, useState } from "react";

import {
  Building2,
  CheckCircle2,
  CircleOff,
  Plus,
  Save,
  Search,
} from "lucide-react";

import {
  createCompany,
  updateCompany,
  setCompanyStatus,
  type CompanyActionState,
} from "./actions";

// Company database record
export type Company = {
  id: string;
  name: string;
  is_active: boolean;
  created_at: string;
};

const initialState: CompanyActionState = {
  success: false,
  message: "",
};

const inputClass =
  "w-full rounded-xl border border-slate-200 " +
  "bg-white px-4 py-3 text-sm text-slate-900 " +
  "outline-none transition focus:border-emerald-600 " +
  "focus:ring-2 focus:ring-emerald-100";

// Display action messages
function Feedback({
  state,
}: {
  state: CompanyActionState;
}) {
  if (!state.message) return null;

  return (
    <div
      role="status"
      className={`rounded-xl px-4 py-3 text-sm ${
        state.success
          ? "bg-emerald-50 text-emerald-800"
          : "bg-red-50 text-red-700"
      }`}
    >
      {state.message}
    </div>
  );
}

// =====================================
// CREATE COMPANY FORM
// =====================================
function CreateCompanyForm() {
  const [state, action, pending] = useActionState(
    createCompany,
    initialState
  );

  return (
    <form
      action={action}
      className="space-y-5 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"
    >
      <div className="flex items-center gap-3">
        <div className="rounded-xl bg-emerald-50 p-3 text-emerald-700">
          <Plus size={22} />
        </div>

        <div>
          <h2 className="font-bold text-slate-900">
            Add New Company
          </h2>

          <p className="text-xs text-slate-500">
            Register a company in Restaurant GPP.
          </p>
        </div>
      </div>

      <div>
        <label
          htmlFor="company-name"
          className="mb-2 block text-sm font-medium text-slate-700"
        >
          Company Name
        </label>

        <input
          id="company-name"
          name="name"
          placeholder="Example: Company A"
          className={inputClass}
          minLength={2}
          maxLength={100}
          required
        />

        <p className="mt-2 text-xs text-slate-400">
          Company names must be unique.
        </p>
      </div>

      <Feedback state={state} />

      <button
        type="submit"
        disabled={pending}
        className="flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-800 px-4 py-3 text-sm font-semibold text-white transition hover:bg-emerald-900 disabled:opacity-50"
      >
        <Plus size={18} />
        {pending ? "Adding Company..." : "Add Company"}
      </button>
    </form>
  );
}

// =====================================
// COMPANY CARD
// =====================================
function CompanyCard({
  company,
}: {
  company: Company;
}) {
  const [nameState, nameAction, namePending] =
    useActionState(updateCompany, initialState);

  const [statusState, statusAction, statusPending] =
    useActionState(setCompanyStatus, initialState);

  return (
    <div className="space-y-5 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
      {/* Company information */}
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex min-w-0 items-center gap-3">
          <div className="rounded-xl bg-emerald-50 p-3 text-emerald-700">
            <Building2 size={22} />
          </div>

          <div className="min-w-0">
            <h3 className="break-words font-bold text-slate-900">
              {company.name}
            </h3>

            <p className="mt-1 text-xs text-slate-400">
              Created{" "}
              {new Date(
                company.created_at
              ).toLocaleDateString("en-GB", {
                timeZone: "UTC",
                year: "numeric",
                month: "short",
                day: "numeric",
              })}
            </p>
          </div>
        </div>

        <span
          className={`rounded-full px-3 py-1 text-xs font-semibold ${
            company.is_active
              ? "bg-emerald-50 text-emerald-700"
              : "bg-red-50 text-red-700"
          }`}
        >
          {company.is_active ? "Active" : "Inactive"}
        </span>
      </div>

      {/* Rename company */}
      <form
        action={nameAction}
        className="space-y-3 border-t border-slate-100 pt-4"
      >
        <input
          type="hidden"
          name="companyId"
          value={company.id}
        />

        <label className="block text-xs font-semibold text-slate-600">
          Company Name
        </label>

        <div className="flex flex-col gap-2 sm:flex-row">
          <input
            key={company.name}
            name="name"
            defaultValue={company.name}
            minLength={2}
            maxLength={100}
            className={inputClass}
            required
          />

          <button
            type="submit"
            disabled={namePending}
            className="flex shrink-0 items-center justify-center gap-2 rounded-xl border border-slate-200 px-4 py-3 text-sm font-semibold text-slate-700 transition hover:bg-slate-50 disabled:opacity-50"
          >
            <Save size={16} />
            {namePending ? "Saving..." : "Save"}
          </button>
        </div>

        <Feedback state={nameState} />
      </form>

      {/* Change company status */}
      <form action={statusAction} className="space-y-2">
        <input
          type="hidden"
          name="companyId"
          value={company.id}
        />

        <input
          type="hidden"
          name="isActive"
          value={company.is_active ? "false" : "true"}
        />

        <button
          type="submit"
          disabled={statusPending}
          className={`flex w-full items-center justify-center gap-2 rounded-xl border px-4 py-3 text-sm font-semibold transition disabled:opacity-50 ${
            company.is_active
              ? "border-red-200 bg-red-50 text-red-700 hover:bg-red-100"
              : "border-emerald-200 bg-emerald-50 text-emerald-800 hover:bg-emerald-100"
          }`}
        >
          {company.is_active ? (
            <CircleOff size={17} />
          ) : (
            <CheckCircle2 size={17} />
          )}

          {statusPending
            ? "Updating..."
            : company.is_active
              ? "Deactivate Company"
              : "Activate Company"}
        </button>

        <Feedback state={statusState} />
      </form>
    </div>
  );
}

// =====================================
// MAIN COMPANY MANAGER
// =====================================
export default function CompanyManager({
  companies,
}: {
  companies: Company[];
}) {
  const [search, setSearch] = useState("");

  const [filter, setFilter] = useState<
    "all" | "active" | "inactive"
  >("all");

  const activeCount = companies.filter(
    (company) => company.is_active
  ).length;

  const inactiveCount =
    companies.length - activeCount;

  const filteredCompanies = companies.filter(
    (company) => {
      const matchesSearch = company.name
        .toLowerCase()
        .includes(search.toLowerCase().trim());

      const matchesFilter =
        filter === "all" ||
        (filter === "active" && company.is_active) ||
        (filter === "inactive" && !company.is_active);

      return matchesSearch && matchesFilter;
    }
  );

  return (
    <div className="space-y-6">
      {/* Header */}
      <div>
        <p className="text-sm font-semibold text-emerald-700">
          Administration
        </p>

        <h1 className="mt-1 text-2xl font-bold text-slate-900 sm:text-3xl">
          Company Management
        </h1>

        <p className="mt-2 text-sm text-slate-500">
          Manage companies served by Restaurant GPP.
        </p>
      </div>

      {/* Statistics */}
      <div className="grid grid-cols-3 gap-3">
        <div className="rounded-2xl border border-slate-200 bg-white p-4">
          <Building2
            size={20}
            className="text-emerald-700"
          />

          <p className="mt-3 text-2xl font-bold text-slate-900">
            {companies.length}
          </p>

          <p className="text-xs text-slate-500">
            Total
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-4">
          <CheckCircle2
            size={20}
            className="text-emerald-700"
          />

          <p className="mt-3 text-2xl font-bold text-slate-900">
            {activeCount}
          </p>

          <p className="text-xs text-slate-500">
            Active
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-4">
          <CircleOff
            size={20}
            className="text-red-500"
          />

          <p className="mt-3 text-2xl font-bold text-slate-900">
            {inactiveCount}
          </p>

          <p className="text-xs text-slate-500">
            Inactive
          </p>
        </div>
      </div>

      {/* Main content */}
      <div className="grid items-start gap-6 xl:grid-cols-[340px_minmax(0,1fr)]">
        <CreateCompanyForm />

        <section className="min-w-0 space-y-4">
          <div>
            <h2 className="text-lg font-bold text-slate-900">
              Registered Companies
            </h2>

            <p className="mt-1 text-sm text-slate-500">
              {filteredCompanies.length} companies shown
            </p>
          </div>

          {/* Search */}
          <div className="relative">
            <Search
              size={19}
              className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400"
            />

            <input
              type="search"
              value={search}
              onChange={(event) =>
                setSearch(event.target.value)
              }
              placeholder="Search companies..."
              aria-label="Search companies"
              className={`${inputClass} pl-12`}
            />
          </div>

          {/* Filters */}
          <div className="grid grid-cols-3 gap-2">
            {(
              [
                ["all", "All"],
                ["active", "Active"],
                ["inactive", "Inactive"],
              ] as const
            ).map(([value, label]) => (
              <button
                key={value}
                type="button"
                onClick={() => setFilter(value)}
                aria-pressed={filter === value}
                className={`rounded-xl px-3 py-2.5 text-sm font-semibold transition ${
                  filter === value
                    ? "bg-emerald-800 text-white"
                    : "border border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          {/* Company list */}
          {filteredCompanies.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-8 text-center">
              <Building2
                size={34}
                className="mx-auto text-slate-300"
              />

              <p className="mt-3 font-semibold text-slate-700">
                No companies found
              </p>

              <p className="mt-2 text-sm text-slate-500">
                Add your first company or change
                your search filters.
              </p>
            </div>
          ) : (
            <div className="space-y-4">
              {filteredCompanies.map((company) => (
                <CompanyCard
                  key={company.id}
                  company={company}
                />
              ))}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
