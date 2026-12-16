"use client";

import { useActionState, useState } from "react";
import { Eye, EyeOff, LockKeyhole, UserRound } from "lucide-react";
import { ActionFeedback } from "@/components/action-feedback";
import { login } from "./actions";

export default function LoginForm() {
  const [state, formAction, isPending] = useActionState(login, { error: null });
  const [visible, setVisible] = useState(false);
  const Toggle = visible ? EyeOff : Eye;
  return (
    <form action={formAction} className="login-form" aria-busy={isPending}>
      <label htmlFor="username">Username</label>
      <div className="login-input">
        <UserRound size={18} aria-hidden="true" />
        <input id="username" name="username" autoComplete="username" autoCapitalize="none"
          spellCheck={false} minLength={3} maxLength={40} placeholder="Staff username" required />
      </div>
      <label htmlFor="password">Password</label>
      <div className="login-input">
        <LockKeyhole size={18} aria-hidden="true" />
        <input id="password" name="password" type={visible ? "text" : "password"} placeholder="Enter password" autoComplete="current-password" required />
        <button type="button" onClick={() => setVisible(!visible)} aria-label={visible ? "Hide password" : "Show password"}>
          <Toggle size={19} />
        </button>
      </div>
      <ActionFeedback message={state.error} success={false} />
      <button className="work-button work-primary" type="submit" disabled={isPending}>{isPending ? "Signing in…" : "Sign in"}</button>
    </form>
  );
}
