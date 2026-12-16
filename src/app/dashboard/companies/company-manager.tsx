
"use client";

import { PageHeading, SummaryStrip } from "@/components/page-heading";
import { useActionState, useState } from "react";

import {
  Building2,
  ChevronDown,
  ChevronUp,
  Plus,
  Search,
  Trash2,
  X,
  RotateCcw,
  Check,
} from "lucide-react";

import {
  createCompany,
  updateCompany,
  setCompanyStatus,
  type CompanyActionState,
} from "./actions";

import {
  addCompanyGroup,
  changeCompanyGroup,
  deleteUnusedCompany,
  type ExtraActionState,
} from "./company-extras-actions";

export type Group = {
  id: string;
  name: string;
  enabled: boolean;
};

export type Company = {
  id: string;
  name: string;
  is_active: boolean;
  created_at: string;
  groups: Group[];
};

export type CategoryOption = {
  id: string;
  name: string;
};

const originalState: CompanyActionState = {
  success: false,
  message: "",
};

const extraState: ExtraActionState = {
  success: false,
  message: "",
};

const inputClass =
  "w-full min-w-0 rounded-xl border border-slate-300 " +
  "bg-white px-3 py-2.5 text-base text-slate-900 " +
  "outline-none focus:border-emerald-600 " +
  "focus:ring-2 focus:ring-emerald-100";

const primaryButton =
  "inline-flex min-h-11 items-center justify-center gap-2 " +
  "rounded-xl bg-emerald-800 px-4 py-2 text-sm " +
  "font-semibold text-white hover:bg-emerald-900 " +
  "disabled:opacity-50";

const softButton =
  "inline-flex min-h-10 items-center justify-center gap-2 " +
  "rounded-xl border border-slate-200 bg-white " +
  "px-3 py-2 text-sm font-semibold text-slate-700 " +
  "hover:bg-slate-50 disabled:opacity-50";

function Feedback({
  state,
}: {
  state: ExtraActionState;
}) {
  if (!state.message) return null;

  return (
    <p
      role="status"
      className={
        "mt-2 text-sm " +
        (state.success
          ? "text-emerald-700"
          : "text-red-700")
      }
    >
      {state.message}
    </p>
  );
}

function NewCompany() {
  const [state, action, pending] = useActionState(
    createCompany,
    originalState
  );

  return (
    <form
      action={action}
      className="rounded-2xl border border-emerald-200 bg-emerald-50/50 p-4 sm:p-5"
    >
      <h2 className="text-lg font-bold text-slate-900">
        Add New Company
      </h2>

      <label
        htmlFor="new-company"
        className="mt-3 block text-sm font-semibold text-slate-700"
      >
        Company name
      </label>

      <div className="mt-2 flex flex-col gap-2 sm:flex-row">
        <input
          id="new-company"
          name="name"
          required
          minLength={2}
          maxLength={100}
          className={inputClass}
          placeholder="Company name"
        />

        <button
          disabled={pending}
          className={primaryButton}
          type="submit"
        >
          <Plus size={17} />
          {pending ? "Adding..." : "Add Company"}
        </button>
      </div>

      {state.message && (
        <p
          role="status"
          className={
            "mt-2 text-sm " +
            (state.success
              ? "text-emerald-700"
              : "text-red-700")
          }
        >
          {state.message}
        </p>
      )}

      <p className="mt-2 text-xs text-slate-500">
        New companies receive Iraqi and Pakistani groups
        automatically if the category SQL migration is installed.
      </p>
    </form>
  );
}

function GroupChip({
  companyId,
  group,
  action,
  pending,
}: {
  companyId: string;
  group: Group;
  action: (data: FormData) => void;
  pending: boolean;
}) {
  return (
    <div className="min-w-0">
      <form action={action}>
        <input
          type="hidden"
          name="company_id"
          value={companyId}
        />

        <input
          type="hidden"
          name="group_id"
          value={group.id}
        />

        <input
          type="hidden"
          name="enabled"
          value={group.enabled ? "false" : "true"}
        />

        <button
          type="submit"
          aria-label={`${group.enabled ? "Remove" : "Restore"} ${group.name}`}
          disabled={pending}
          className={
            "inline-flex min-h-10 items-center gap-2 " +
            "rounded-xl border px-3 py-2 text-sm " +
            "font-semibold disabled:opacity-50 " +
            (group.enabled
              ? "border-emerald-200 bg-emerald-50 text-emerald-900 hover:bg-red-50"
              : "border-slate-200 bg-slate-100 text-slate-600 hover:bg-emerald-50")
          }
        >
          {group.enabled ? (
            <X size={15} />
          ) : (
            <RotateCcw size={15} />
          )}

          {group.name}
        </button>
      </form>
    </div>
  );
}

function GroupSettings({
  company,
  options,
}: {
  company: Company;
  options: CategoryOption[];
}) {
  const [state, action, pending] = useActionState(
    addCompanyGroup,
    extraState
  );

  // The button moves between lists after a save. Keep feedback outside both lists.
  const [groupState, groupAction, changing] = useActionState(
    changeCompanyGroup,
    extraState
  );

  const active = company.groups.filter(
    (group) => group.enabled
  );

  const removed = company.groups.filter(
    (group) => !group.enabled
  );

  return (
    <section className="rounded-xl border border-slate-200 bg-slate-50 p-4">
      <h4 className="font-bold text-slate-900">
        Attendance Groups
      </h4>

      <p className="mt-1 text-xs text-slate-500">
        Manage these groups only for {company.name}.
        Removing a group hides it and keeps past counts saved.
      </p>

      <p className="mt-4 text-sm font-semibold text-slate-700">
        Active ({active.length})
      </p>

      <div className="mt-2 flex flex-wrap gap-2">
        {active.map((group) => (
          <GroupChip
            key={group.id}
            companyId={company.id}
            group={group}
            action={groupAction}
            pending={pending || changing}
          />
        ))}

        {active.length === 0 && (
          <span className="text-sm text-red-700">
            No active groups
          </span>
        )}
      </div>

      {removed.length > 0 && (
        <>
          <p className="mt-4 text-sm font-semibold text-slate-600">
            Removed — click to restore
          </p>

          <div className="mt-2 flex flex-wrap gap-2">
            {removed.map((group) => (
              <GroupChip
                key={group.id}
                companyId={company.id}
                group={group}
                action={groupAction}
                pending={pending || changing}
              />
            ))}
          </div>
        </>
      )}

      {!changing && <Feedback state={groupState} />}

      <form action={action} className="mt-4 space-y-2">
        <input
          type="hidden"
          name="company_id"
          value={company.id}
        />

        <label
          htmlFor={`group-${company.id}`}
          className="block text-sm font-semibold text-slate-700"
        >
          Add another group
        </label>

        <div className="flex flex-col gap-2 sm:flex-row">
          <input
            id={`group-${company.id}`}
            name="group_name"
            list={`group-options-${company.id}`}
            required
            minLength={2}
            maxLength={40}
            placeholder="e.g. Indian, Nepali, Contractor"
            className={inputClass}
          />

          <datalist
            id={`group-options-${company.id}`}
          >
            {options.map((option) => (
              <option
                key={option.id}
                value={option.name}
              />
            ))}
          </datalist>

          <button
            className={primaryButton}
            disabled={pending || changing}
            type="submit"
          >
            <Plus size={17} />
            {pending ? "Adding..." : "Add Group"}
          </button>
        </div>

        <Feedback state={state} />
      </form>
    </section>
  );
}

function CompanyCard({
  company,
  options,
}: {
  company: Company;
  options: CategoryOption[];
}) {
  const [open, setOpen] = useState(false);
  const [showDelete, setShowDelete] = useState(false);
  const [confirmation, setConfirmation] = useState("");

  const [nameState, nameAction, namePending] =
    useActionState(updateCompany, originalState);

  const [statusState, statusAction, statusPending] =
    useActionState(setCompanyStatus, originalState);

  const [deleteState, deleteAction, deletePending] =
    useActionState(deleteUnusedCompany, extraState);

  const activeCount = company.groups.filter(
    (group) => group.enabled
  ).length;

  return (
    <article className="work-panel company-row">
      <div className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between sm:p-5">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <Building2
              size={36}
              className="company-icon"
            />

            <h3 className="break-words text-lg font-bold text-slate-900">
              {company.name}
            </h3>

            <span
              className={
                "rounded-full px-2.5 py-1 text-xs font-bold " +
                (company.is_active
                  ? "bg-emerald-100 text-emerald-800"
                  : "bg-slate-100 text-slate-600")
              }
            >
              {company.is_active ? "Active" : "Inactive"}
            </span>
          </div>

          <p className="mt-1 text-xs text-slate-500">
            {activeCount} active attendance groups
          </p>
        </div>

        <button
          type="button"
          onClick={() => setOpen(!open)}
          aria-expanded={open}
          aria-controls={`company-${company.id}`}
          className={softButton}
        >
          Manage

          {open ? (
            <ChevronUp size={17} />
          ) : (
            <ChevronDown size={17} />
          )}
        </button>
      </div>

      {open && (
        <div
          id={`company-${company.id}`}
          className="space-y-4 border-t border-slate-100 p-4 sm:p-5"
        >
          <div className="grid gap-4 lg:grid-cols-2">
            {/* Rename company */}
            <form
              action={nameAction}
              className="rounded-xl border border-slate-200 p-4"
            >
              <h4 className="font-bold text-slate-900">
                Rename Company
              </h4>

              <input
                type="hidden"
                name="companyId"
                value={company.id}
              />

              <label
                htmlFor={`rename-${company.id}`}
                className="mt-3 block text-sm font-semibold text-slate-700"
              >
                Company name
              </label>

              <input
                id={`rename-${company.id}`}
                name="name"
                key={company.name}
                defaultValue={company.name}
                minLength={2}
                maxLength={100}
                required
                className={`${inputClass} mt-2`}
              />

              <button
                disabled={namePending}
                type="submit"
                className={`${primaryButton} mt-3`}
              >
                {namePending ? "Saving..." : "Save Name"}
              </button>

              {nameState.message && (
                <p
                  role="status"
                  className={
                    "mt-2 text-sm " +
                    (nameState.success
                      ? "text-emerald-700"
                      : "text-red-700")
                  }
                >
                  {nameState.message}
                </p>
              )}
            </form>

            {/* Deactivate or reactivate */}
            <form
              action={statusAction}
              className="rounded-xl border border-slate-200 p-4"
            >
              <h4 className="font-bold text-slate-900">
                Company Status
              </h4>

              <p className="mt-2 text-sm text-slate-600">
                {company.is_active
                  ? "Deactivate to stop new entries while keeping history."
                  : "Activate to include the company in active attendance entry again."}
              </p>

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
                className={
                  "mt-4 " +
                  (company.is_active
                    ? "inline-flex min-h-11 items-center rounded-xl border border-amber-300 bg-amber-50 px-4 py-2 font-semibold text-amber-800"
                    : primaryButton)
                }
              >
                {statusPending
                  ? "Updating..."
                  : company.is_active
                    ? "Deactivate Company"
                    : "Reactivate Company"}
              </button>

              {statusState.message && (
                <p
                  role="status"
                  className={
                    "mt-2 text-sm " +
                    (statusState.success
                      ? "text-emerald-700"
                      : "text-red-700")
                  }
                >
                  {statusState.message}
                </p>
              )}
            </form>
          </div>

          {/* Groups managed inside each company */}
          <GroupSettings
            company={company}
            options={options}
          />

          {/* Guarded permanent deletion */}
          <section className="rounded-xl border border-red-200 bg-red-50/50 p-4">
            <button
              type="button"
              onClick={() => setShowDelete(!showDelete)}
              className="inline-flex items-center gap-2 text-sm font-bold text-red-800"
            >
              <Trash2 size={17} />
              Delete Company

              {showDelete ? (
                <ChevronUp size={16} />
              ) : (
                <ChevronDown size={16} />
              )}
            </button>

            {showDelete && (
              <form
                action={deleteAction}
                className="mt-3 space-y-3"
              >
                <p className="text-sm text-red-800">
                  Permanent deletion is allowed only
                  for companies with no operational
                  records. Otherwise, use Deactivate
                  Company.
                </p>

                <label
                  htmlFor={`confirm-${company.id}`}
                  className="block text-sm font-semibold text-slate-700"
                >
                  Type <strong>{company.name}</strong> to confirm
                </label>

                <input
                  id={`confirm-${company.id}`}
                  name="confirm_name"
                  value={confirmation}
                  onChange={(e) =>
                    setConfirmation(e.target.value)
                  }
                  className={inputClass}
                  autoComplete="off"
                />

                <input
                  type="hidden"
                  name="company_id"
                  value={company.id}
                />

                <button
                  disabled={
                    deletePending ||
                    confirmation.trim() !== company.name
                  }
                  type="submit"
                  className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-red-700 px-4 py-2 text-sm font-bold text-white hover:bg-red-800 disabled:opacity-40"
                >
                  <Trash2 size={16} />

                  {deletePending
                    ? "Deleting..."
                    : "Permanently Delete"}
                </button>

                <Feedback state={deleteState} />
              </form>
            )}
          </section>
        </div>
      )}
    </article>
  );
}

export default function CompanyManager({
  companies,
  categoryOptions,
}: {
  companies: Company[];
  categoryOptions: CategoryOption[];
}) {
  const [showAdd, setShowAdd] = useState(false);
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState<
    "all" | "active" | "inactive"
  >("all");

  const activeCount = companies.filter(
    (company) => company.is_active
  ).length;

  const visible = companies.filter(
    (company) =>
      company.name
        .toLowerCase()
        .includes(search.trim().toLowerCase()) &&
      (filter === "all" ||
        company.is_active === (filter === "active"))
  );

  return (
    <div className="operations-page company-directory">
      <PageHeading title="Companies" description="Manage companies and their attendance groups."
        actions={<button type="button" aria-expanded={showAdd} onClick={() => setShowAdd(!showAdd)}
          className="work-button work-primary">
          {showAdd ? <X size={18} /> : <Plus size={18} />}{showAdd ? "Close" : "Add company"}
        </button>} />
      {showAdd && <NewCompany />}
      <SummaryStrip items={[
        { label: "All companies", value: companies.length },
        { label: "Active", value: activeCount },
        { label: "Inactive", value: companies.length - activeCount },
      ]} />

      <div className="flex flex-col gap-3 rounded-2xl border border-slate-200 bg-white p-3 sm:flex-row sm:items-center sm:justify-between sm:p-4">
        <label className="flex min-w-0 flex-1 items-center gap-2">
          <Search
            size={18}
            className="text-emerald-700"
          />

          <input
            value={search}
            onChange={(e) =>
              setSearch(e.target.value)
            }
            type="search"
            placeholder="Search companies..."
            aria-label="Search companies"
            className="min-w-0 w-full rounded-lg bg-slate-50 px-3 py-2 text-base outline-none"
          />
        </label>

        <div
          className="flex flex-wrap gap-2"
          role="group"
          aria-label="Company status filter"
        >
          {(["all", "active", "inactive"] as const).map(
            (value) => (
              <button
                key={value}
                type="button"
                onClick={() => setFilter(value)}
                aria-pressed={filter === value}
                className={
                  "rounded-lg px-3 py-2 text-sm font-semibold capitalize " +
                  (filter === value
                    ? "bg-emerald-800 text-white"
                    : "bg-slate-100 text-slate-700")
                }
              >
                {value}
              </button>
            )
          )}
        </div>
      </div>

      <div className="company-list">
        {visible.map((company) => (
          <CompanyCard
            key={company.id}
            company={company}
            options={categoryOptions}
          />
        ))}

        {visible.length === 0 && (
          <div className="rounded-xl border border-slate-200 bg-white p-8 text-center text-slate-500">
            No companies match your search.
          </div>
        )}
      </div>

      <p className="flex items-start gap-2 text-xs text-slate-500">
        <Check
          size={15}
          className="shrink-0"
        />
        Removed attendance groups and inactive companies
        keep their existing history.
      </p>
    </div>
  );
}
