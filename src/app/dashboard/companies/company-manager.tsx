"use client";

import { useActionState, useState } from "react";
import { ChevronDown, ChevronUp, Plus, Search } from "lucide-react";

import { PageHeading, SummaryStrip } from "@/components/page-heading";
import { ActionFeedback } from "@/components/action-feedback";

import {
  createCompany,
  updateCompany,
  setCompanyStatus,
  type CompanyActionState,
} from "./actions";
import styles from "./directory.module.css";

export type Company = {
  id: string;
  name: string;
  is_active: boolean;
  created_at: string;
};

const initialState: CompanyActionState = { success: false, message: "" };

const dateFormat = new Intl.DateTimeFormat("en-GB", {
  timeZone: "UTC",
  year: "numeric",
  month: "short",
  day: "numeric",
});

function CreateCompanyForm() {
  const [state, action, pending] = useActionState(createCompany, initialState);

  return (
    <form action={action} className={styles.form}>
      <h2 className={styles.panelTitle}>Add New Company</h2>
      <div className={styles.field}>
        <label htmlFor="company-name" className={styles.fieldLabel}>Company Name</label>
        <input
          id="company-name"
          name="name"
          className={styles.input}
          dir="auto"
          minLength={2}
          maxLength={100}
          aria-describedby="company-name-hint"
          required
        />
        <p id="company-name-hint" className={styles.helper}>Company names must be unique.</p>
      </div>
      <ActionFeedback message={state.message} success={state.success} />
      <button type="submit" disabled={pending} className="work-button work-primary">
        {pending ? "Adding Company..." : "Add Company"}
      </button>
    </form>
  );
}

function CompanyRow({ company }: { company: Company }) {
  const [editing, setEditing] = useState(false);
  const [nameState, nameAction, namePending] = useActionState(updateCompany, initialState);
  const [statusState, statusAction, statusPending] = useActionState(setCompanyStatus, initialState);
  const editorId = `company-editor-${company.id}`;
  const nameId = `company-name-${company.id}`;
  const Chevron = editing ? ChevronUp : ChevronDown;

  return (
    <li className={styles.record}>
      <div className={`${styles.row} ${styles.companyRow}`}>
        <h3 className={styles.identity}><bdi>{company.name}</bdi></h3>
        <p className={styles.meta}>
          <span className="md:sr-only">Created </span>
          <time dateTime={company.created_at}>{dateFormat.format(new Date(company.created_at))}</time>
        </p>
        <span className={styles.status} data-active={company.is_active}>
          {company.is_active ? "Active" : "Inactive"}
        </span>
        <button
          type="button"
          className={`work-button ${styles.rowAction}`}
          aria-expanded={editing}
          aria-controls={editorId}
          onClick={() => setEditing(!editing)}
        >
          Manage <span className="sr-only"><bdi>{company.name}</bdi></span>
          <Chevron size={16} aria-hidden="true" />
        </button>
      </div>
      <div id={editorId} className={styles.editor} hidden={!editing}>
        <form action={nameAction} className={styles.form}>
          <input type="hidden" name="companyId" value={company.id} />
          <div className={styles.field}>
            <label htmlFor={nameId} className={styles.fieldLabel}>Company Name</label>
            <input
              id={nameId}
              key={company.name}
              name="name"
              defaultValue={company.name}
              dir="auto"
              minLength={2}
              maxLength={100}
              className={styles.input}
              required
            />
          </div>
          <ActionFeedback message={nameState.message} success={nameState.success} />
          <button type="submit" disabled={namePending} className="work-button work-primary">
            {namePending ? "Saving..." : "Save"}
          </button>
        </form>
        <form action={statusAction} className={styles.form}>
          <input type="hidden" name="companyId" value={company.id} />
          <input type="hidden" name="isActive" value={company.is_active ? "false" : "true"} />
          <button
            type="submit"
            disabled={statusPending}
            className={`work-button ${company.is_active ? styles.danger : ""}`}
          >
            {statusPending ? "Updating..." : company.is_active ? "Deactivate Company" : "Activate Company"}
          </button>
          <ActionFeedback message={statusState.message} success={statusState.success} />
        </form>
      </div>
    </li>
  );
}

const filters = [["all", "All"], ["active", "Active"], ["inactive", "Inactive"]] as const;

export default function CompanyManager({ companies }: { companies: Company[] }) {
  const [adding, setAdding] = useState(false);
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState<(typeof filters)[number][0]>("all");
  const activeCount = companies.filter((company) => company.is_active).length;
  const query = search.trim().toLowerCase();

  const filteredCompanies = companies.filter((company) =>
    company.name.toLowerCase().includes(query) &&
    (filter === "all" || company.is_active === (filter === "active"))
  );

  return (
    <div className={styles.page}>
      <PageHeading
        title="Companies"
        description="Manage the companies served by the restaurant."
        actions={
          <button
            type="button"
            className="work-button work-primary"
            aria-expanded={adding}
            aria-controls="create-company"
            onClick={() => setAdding(!adding)}
          >
            {adding ? <ChevronUp size={18} aria-hidden="true" /> : <Plus size={18} aria-hidden="true" />}
            Add Company
          </button>
        }
      />

      <div id="create-company" hidden={!adding} className={`work-panel ${styles.formPanel}`}>
        <CreateCompanyForm />
      </div>

      <SummaryStrip items={[
        { label: "Total companies", value: companies.length },
        { label: "Active", value: activeCount },
        { label: "Inactive", value: companies.length - activeCount },
      ]} />

      <section className={`work-panel ${styles.section}`} aria-labelledby="registered-companies">
        <h2 id="registered-companies" className={styles.sectionTitle}>Registered Companies</h2>
        <div className={styles.toolbar}>
          <div className={styles.search}>
            <Search size={17} aria-hidden="true" />
            <input
              type="search"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Search companies"
              aria-label="Search companies"
              className={`${styles.input} ${styles.searchInput}`}
            />
          </div>
          <div className={styles.filters} role="group" aria-label="Company status">
            {filters.map(([value, label]) => (
              <button
                type="button"
                key={value}
                onClick={() => setFilter(value)}
                aria-pressed={filter === value}
                className="work-button"
              >
                {label}
              </button>
            ))}
          </div>
          <p className={styles.helper} role="status">
            {filteredCompanies.length} {filteredCompanies.length === 1 ? "company" : "companies"} shown
          </p>
        </div>

        {filteredCompanies.length ? (
          <>
            <div className={`${styles.listHeader} ${styles.companyRow}`} aria-hidden="true">
              <span>Company</span><span>Created</span><span>Status</span><span>Actions</span>
            </div>
            <ul role="list">
              {filteredCompanies.map((company) => <CompanyRow key={company.id} company={company} />)}
            </ul>
          </>
        ) : (
          <p className={styles.empty}>
            <strong>No companies found</strong>
            {companies.length ? "Try a different search or status." : "Add your first company to register it here."}
          </p>
        )}
      </section>
    </div>
  );
}
