"use client";

import { useActionState } from "react";

import { login } from "./actions";

export default function LoginForm() {
  const [state, formAction, isPending] = useActionState(login, { error: null });

  return (
    <form action={formAction} className="login-form" aria-busy={isPending}>
      <label htmlFor="username">Username</label>
      <input
        id="username"
        name="username"
        autoComplete="username"
        autoCapitalize="none"
        spellCheck={false}
        minLength={3}
        maxLength={40}
        required
      />
      <label htmlFor="password">Password</label>
      <input id="password" name="password" type="password" autoComplete="current-password" required />
      {state.error && <p className="login-error" role="alert">{state.error}</p>}
      <button className="work-button work-primary" type="submit" disabled={isPending}>{isPending ? "Signing in…" : "Sign In"}</button>
    </form>
  );
}
