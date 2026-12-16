import type { Metadata } from "next";
import { Brand } from "@/components/brand";
import LoginForm from "./login-form";

export const metadata: Metadata = {
  title: "Sign in | GPP Restaurant",
  description: "GPP Restaurant staff sign-in",
};

export default function LoginPage() {
  return (
    <main className="login-layout">
      <section className="login-content" aria-labelledby="login-title">
        <div className="login-inner">
          <div className="brand"><Brand /></div>
          <h1 id="login-title">Welcome back</h1>
          <p>Sign in to your staff account.</p>
          <LoginForm />
        </div>
      </section>
    </main>
  );
}
