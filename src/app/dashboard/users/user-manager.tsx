
"use client";

import { useActionState } from "react";
import {
  KeyRound,
  UserPlus,
  UserRound,
  UsersRound,
} from "lucide-react";

import {
  createMember,
  changeMemberUsername,
  resetMemberPassword,
  setMemberStatus,
  type UserActionState,
} from "./actions";

export type StaffUser = {
  id: string;
  username: string;
  role: string;
  is_active: boolean;
  created_at: string;
};

const initialState: UserActionState = {
  ok: false,
  message: "",
};

const inputClass =
  "w-full min-w-0 rounded-xl border border-slate-200 " +
  "bg-white px-3 py-3 text-sm text-slate-900 outline-none " +
  "focus:border-emerald-600 focus:ring-2 focus:ring-emerald-100";

function Feedback({ state }: { state: UserActionState }) {
  if (!state.message) return null;

  return (
    <p
      role="status"
      className={`rounded-lg px-3 py-2 text-xs ${
        state.ok
          ? "bg-emerald-50 text-emerald-800"
          : "bg-red-50 text-red-700"
      }`}
    >
      {state.message}
    </p>
  );
}

// FORM: CREATE A NEW MEMBER
function CreateMemberForm() {
  const [state, action, pending] = useActionState(
    createMember,
    initialState
  );

  return (
    <form
      action={action}
      className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"
    >
      <div className="flex items-center gap-3">
        <div className="rounded-xl bg-emerald-50 p-3 text-emerald-700">
          <UserPlus size={22} />
        </div>
        <div>
          <h2 className="font-bold text-slate-900">
            Create Member
          </h2>
          <p className="text-xs text-slate-500">
            Username and password login
          </p>
        </div>
      </div>

      <div>
        <label className="mb-1.5 block text-sm font-medium">
          Username
        </label>
        <input
          name="username"
          className={inputClass}
          placeholder="example: kitchen01"
          autoComplete="off"
          pattern="[A-Za-z0-9._-]{3,40}"
          minLength={3}
          maxLength={40}
          required
        />
      </div>

      <div>
        <label className="mb-1.5 block text-sm font-medium">
          Password
        </label>
        <input
          name="password"
          type="password"
          className={inputClass}
          minLength={12}
          autoComplete="new-password"
          placeholder="Minimum 12 characters"
          required
        />
      </div>

      <div>
        <label className="mb-1.5 block text-sm font-medium">
          Confirm Password
        </label>
        <input
          name="confirmPassword"
          type="password"
          className={inputClass}
          minLength={12}
          autoComplete="new-password"
          placeholder="Repeat password"
          required
        />
      </div>

      <Feedback state={state} />

      <button
        type="submit"
        disabled={pending}
        className="w-full rounded-xl bg-emerald-800 px-4 py-3 text-sm font-semibold text-white hover:bg-emerald-900 disabled:opacity-50"
      >
        {pending ? "Creating..." : "Create Member"}
      </button>
    </form>
  );
}

// FORM: EDIT AN EXISTING MEMBER
function MemberCard({ user }: { user: StaffUser }) {
  const [nameState, nameAction, namePending] =
    useActionState(changeMemberUsername, initialState);

  const [passwordState, passwordAction, passwordPending] =
    useActionState(resetMemberPassword, initialState);

  const [statusState, statusAction, statusPending] =
    useActionState(setMemberStatus, initialState);

  return (
    <article className="space-y-5 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex min-w-0 items-center gap-3">
          <div className="rounded-xl bg-slate-100 p-3 text-slate-600">
            <UserRound size={21} />
          </div>
          <div className="min-w-0">
            <p className="break-all font-bold text-slate-900">
              {user.username}
            </p>
            <p className="text-xs text-slate-500">
              Member
            </p>
          </div>
        </div>

        <span
          className={`rounded-full px-3 py-1 text-xs font-semibold ${
            user.is_active
              ? "bg-emerald-50 text-emerald-700"
              : "bg-red-50 text-red-700"
          }`}
        >
          {user.is_active ? "Active" : "Inactive"}
        </span>
      </div>

      {/* Change username */}
      <form action={nameAction} className="space-y-2">
        <input type="hidden" name="userId" value={user.id} />
        <label className="block text-xs font-semibold text-slate-600">
          Change Username
        </label>
        <div className="flex flex-col gap-2 sm:flex-row">
          <input
            key={`${user.id}-${user.username}`}
            name="username"
            defaultValue={user.username}
            className={inputClass}
            required
          />
          <button
            disabled={namePending}
            className="shrink-0 rounded-xl border border-slate-200 px-4 py-3 text-sm font-semibold hover:bg-slate-50 disabled:opacity-50"
          >
            {namePending ? "Saving..." : "Save"}
          </button>
        </div>
        <Feedback state={nameState} />
      </form>

      {/* Reset password */}
      <form action={passwordAction} className="space-y-2">
        <input type="hidden" name="userId" value={user.id} />
        <label className="flex items-center gap-2 text-xs font-semibold text-slate-600">
          <KeyRound size={15} />
          Set New Password
        </label>
        <div className="flex flex-col gap-2 sm:flex-row">
          <input
            name="newPassword"
            type="password"
            autoComplete="new-password"
            minLength={12}
            placeholder="New password (12+ characters)"
            className={inputClass}
            required
          />
          <button
            disabled={passwordPending}
            className="shrink-0 rounded-xl border border-slate-200 px-4 py-3 text-sm font-semibold hover:bg-slate-50 disabled:opacity-50"
          >
            {passwordPending ? "Updating..." : "Reset"}
          </button>
        </div>
        <Feedback state={passwordState} />
      </form>

      {/* Activate / deactivate */}
      <form action={statusAction} className="space-y-2">
        <input type="hidden" name="userId" value={user.id} />
        <input
          type="hidden"
          name="active"
          value={user.is_active ? "false" : "true"}
        />
        <button
          disabled={statusPending}
          className={`w-full rounded-xl border px-4 py-3 text-sm font-semibold disabled:opacity-50 ${
            user.is_active
              ? "border-red-200 bg-red-50 text-red-700 hover:bg-red-100"
              : "border-emerald-200 bg-emerald-50 text-emerald-800 hover:bg-emerald-100"
          }`}
        >
          {statusPending
            ? "Updating..."
            : user.is_active
              ? "Deactivate Member"
              : "Activate Member"}
        </button>
        <Feedback state={statusState} />
      </form>
    </article>
  );
}

export default function UserManager({
  users,
}: {
  users: StaffUser[];
}) {
  const admins = users.filter(
    (user) => user.role === "super_admin"
  );
  const members = users.filter(
    (user) => user.role === "member"
  );

  return (
    <div className="space-y-6">
      <div>
        <p className="text-sm font-semibold text-emerald-700">
          Administration
        </p>
        <h1 className="mt-1 text-2xl font-bold text-slate-900 sm:text-3xl">
          User Management
        </h1>
        <p className="mt-2 text-sm text-slate-500">
          Manage Restaurant GPP staff accounts and access.
        </p>
      </div>

      <div className="grid grid-cols-2 gap-3">
        <div className="rounded-2xl border border-slate-200 bg-white p-4">
          <UsersRound className="text-emerald-700" size={21} />
          <p className="mt-3 text-2xl font-bold">{users.length}</p>
          <p className="text-xs text-slate-500">Total Users</p>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-4">
          <UserRound className="text-emerald-700" size={21} />
          <p className="mt-3 text-2xl font-bold">
            {members.filter((m) => m.is_active).length}
          </p>
          <p className="text-xs text-slate-500">Active Members</p>
        </div>
      </div>

      <div className="grid items-start gap-6 xl:grid-cols-[360px_minmax(0,1fr)]">
        <CreateMemberForm />

        <div className="min-w-0 space-y-4">
          <h2 className="text-lg font-bold text-slate-900">
            Staff Accounts ({members.length})
          </h2>

          {members.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-8 text-center text-sm text-slate-500">
              No Members yet. Create your first Member.
            </div>
          ) : (
            members.map((user) => (
              <MemberCard key={user.id} user={user} />
            ))
          )}

          <h2 className="pt-3 text-lg font-bold text-slate-900">
            Administrators
          </h2>

          {admins.map((admin) => (
            <div
              key={admin.id}
              className="flex items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white p-4"
            >
              <div>
                <p className="font-semibold text-slate-900">
                  {admin.username}
                </p>
                <p className="text-xs text-slate-500">
                  Super Admin
                </p>
              </div>
              <span className="rounded-full bg-emerald-50 px-3 py-1 text-xs text-emerald-700">
                {admin.is_active ? "Active" : "Inactive"}
              </span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
