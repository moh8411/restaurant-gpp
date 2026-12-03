"use client";

import { useActionState, useState } from "react";
import { ChevronDown, ChevronUp, UserPlus } from "lucide-react";

import { PageHeading, SummaryStrip } from "@/components/page-heading";
import { ActionFeedback } from "@/components/action-feedback";

import {
  createMember,
  changeMemberUsername,
  resetMemberPassword,
  setMemberStatus,
  type UserActionState,
} from "./actions";
import styles from "../companies/directory.module.css";

export type StaffUser = {
  id: string;
  username: string;
  role: string;
  is_active: boolean;
  created_at: string;
};

const initialState: UserActionState = { ok: false, message: "" };

function CreateMemberForm() {
  const [state, action, pending] = useActionState(createMember, initialState);

  return (
    <form action={action} className={styles.form}>
      <h2 className={styles.panelTitle}>Create Member</h2>

      <div className={styles.field}>
        <label htmlFor="member-username" className={styles.fieldLabel}>Username</label>
        <input
          id="member-username"
          name="username"
          className={styles.input}
          autoComplete="off"
          autoCapitalize="none"
          spellCheck={false}
          pattern={"[A-Za-z0-9._\\-]{3,40}"}
          minLength={3}
          maxLength={40}
          aria-describedby="member-username-hint"
          required
        />
        <p id="member-username-hint" className={styles.helper}>
          Use 3–40 English letters, numbers, dots, underscores, or hyphens.
        </p>
      </div>

      <div className={styles.formFields}>
        <div className={styles.field}>
          <label htmlFor="member-password" className={styles.fieldLabel}>Password</label>
          <input
            id="member-password"
            name="password"
            type="password"
            className={styles.input}
            minLength={12}
            autoComplete="new-password"
            aria-describedby="member-password-hint"
            required
          />
          <p id="member-password-hint" className={styles.helper}>Use at least 12 characters.</p>
        </div>
        <div className={styles.field}>
          <label htmlFor="member-confirm-password" className={styles.fieldLabel}>Confirm Password</label>
          <input
            id="member-confirm-password"
            name="confirmPassword"
            type="password"
            className={styles.input}
            minLength={12}
            autoComplete="new-password"
            required
          />
        </div>
      </div>

      <ActionFeedback message={state.message} success={state.ok} />

      <button type="submit" disabled={pending} className="work-button work-primary">
        {pending ? "Creating..." : "Create Member"}
      </button>
    </form>
  );
}

function MemberRow({ user }: { user: StaffUser }) {
  const [editing, setEditing] = useState(false);
  const [nameState, nameAction, namePending] = useActionState(changeMemberUsername, initialState);
  const [passwordState, passwordAction, passwordPending] = useActionState(resetMemberPassword, initialState);
  const [statusState, statusAction, statusPending] = useActionState(setMemberStatus, initialState);
  const editorId = `member-editor-${user.id}`;
  const nameId = `member-name-${user.id}`;
  const passwordId = `member-password-${user.id}`;
  const Chevron = editing ? ChevronUp : ChevronDown;

  return (
    <li className={styles.record}>
      <div className={`${styles.row} ${styles.userRow}`}>
        <h3 className={styles.identity}><bdi>{user.username}</bdi></h3>
        <p className={styles.meta}>Member</p>
        <span className={styles.status} data-active={user.is_active}>
          {user.is_active ? "Active" : "Inactive"}
        </span>
        <button
          type="button"
          className={`work-button ${styles.rowAction}`}
          aria-expanded={editing}
          aria-controls={editorId}
          onClick={() => setEditing(!editing)}
        >
          Manage <span className="sr-only"><bdi>{user.username}</bdi></span>
          <Chevron size={16} aria-hidden="true" />
        </button>
      </div>

      <div id={editorId} className={styles.editor} hidden={!editing}>
        <form action={nameAction} className={styles.form}>
          <input type="hidden" name="userId" value={user.id} />
          <div className={styles.field}>
            <label htmlFor={nameId} className={styles.fieldLabel}>Change Username</label>
            <input
              id={nameId}
              key={user.username}
              name="username"
              defaultValue={user.username}
              dir="auto"
              autoCapitalize="none"
              spellCheck={false}
              className={styles.input}
              required
            />
          </div>
          <button type="submit" disabled={namePending} className="work-button work-primary">
            {namePending ? "Saving..." : "Save"}
          </button>
          <ActionFeedback message={nameState.message} success={nameState.ok} />
        </form>

        <form action={passwordAction} className={styles.form}>
          <input type="hidden" name="userId" value={user.id} />
          <div className={styles.field}>
            <label htmlFor={passwordId} className={styles.fieldLabel}>Set New Password</label>
            <input
              id={passwordId}
              type="password"
              name="newPassword"
              className={styles.input}
              minLength={12}
              autoComplete="new-password"
              aria-label="New password"
              aria-describedby={`${passwordId}-hint`}
              required
            />
            <p id={`${passwordId}-hint`} className={styles.helper}>Use at least 12 characters.</p>
          </div>
          <button type="submit" disabled={passwordPending} className="work-button">
            {passwordPending ? "Updating..." : "Reset Password"}
          </button>
          <ActionFeedback message={passwordState.message} success={passwordState.ok} />
        </form>

        <form action={statusAction} className={styles.form}>
          <input type="hidden" name="userId" value={user.id} />
          <input type="hidden" name="active" value={user.is_active ? "false" : "true"} />
          <button
            type="submit"
            disabled={statusPending}
            className={`work-button ${user.is_active ? styles.danger : ""}`}
          >
            {statusPending ? "Updating..." : user.is_active ? "Deactivate Member" : "Activate Member"}
          </button>
          <ActionFeedback message={statusState.message} success={statusState.ok} />
        </form>
      </div>
    </li>
  );
}

export default function UserManager({ users }: { users: StaffUser[] }) {
  const [adding, setAdding] = useState(false);
  const admins = users.filter((user) => user.role === "super_admin");
  const members = users.filter((user) => user.role === "member");

  return (
    <div className={`${styles.page} ${styles.staff}`}>
      <PageHeading
        title="Staff Accounts"
        description="Manage staff logins and account access."
        actions={
          <button
            type="button"
            className="work-button work-primary"
            aria-expanded={adding}
            aria-controls="create-member"
            onClick={() => setAdding(!adding)}
          >
            {adding ? <ChevronUp size={18} aria-hidden="true" /> : <UserPlus size={18} aria-hidden="true" />}
            Add Member
          </button>
        }
      />

      <div id="create-member" hidden={!adding} className={`work-panel ${styles.formPanel}`}>
        <CreateMemberForm />
      </div>

      <SummaryStrip items={[
        { label: "Total users", value: users.length },
        { label: "Active members", value: members.filter((member) => member.is_active).length },
      ]} />

      <section className={`work-panel ${styles.section}`} aria-labelledby="members-heading">
        <h2 id="members-heading" className={styles.sectionTitle}>Staff Accounts ({members.length})</h2>

        {members.length ? (
          <>
            <div className={`${styles.listHeader} ${styles.userRow}`} aria-hidden="true">
              <span>Username</span><span>Role</span><span>Status</span><span>Actions</span>
            </div>
            <ul role="list">
              {members.map((user) => <MemberRow key={user.id} user={user} />)}
            </ul>
          </>
        ) : (
          <p className={styles.empty}>No members yet. Add a member to give them a staff login.</p>
        )}
      </section>

      <section className={`work-panel ${styles.section}`} aria-labelledby="administrators-heading">
        <h2 id="administrators-heading" className={styles.sectionTitle}>Administrators</h2>
        {admins.length ? (
          <ul role="list">
            {admins.map((admin) => (
              <li className={styles.record} key={admin.id}>
                <div className={`${styles.row} ${styles.userRow}`}>
                  <h3 className={styles.identity}><bdi>{admin.username}</bdi></h3>
                  <p className={styles.meta}>Super Admin</p>
                  <span className={styles.status} data-active={admin.is_active}>
                    {admin.is_active ? "Active" : "Inactive"}
                  </span>
                </div>
              </li>
            ))}
          </ul>
        ) : (
          <p className={styles.empty}>No administrators listed.</p>
        )}
      </section>
    </div>
  );
}
