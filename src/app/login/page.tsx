import type { Metadata } from "next";
import { Brand } from "@/components/brand";

import LoginForm from "./login-form";

export const metadata: Metadata = {
  title: "Sign In | Restaurant GPP",
  description: "Restaurant GPP staff sign-in",
};

export default function LoginPage() {
  return (
    <main className="login-layout">
      <header className="login-brand">
        <p className="brand"><Brand /></p>
        <p className="login-brand-caption">Stock, purchasing, and meal service</p>
      </header>
      <section className="login-content" aria-labelledby="login-title">
        <div className="login-section-title">
          <h1 id="login-title">Staff sign-in</h1>
          <p>Use your staff username and password.</p>
        </div>
        <LoginForm />
      </section>
    </main>
  );
}
