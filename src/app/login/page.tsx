
import type { Metadata } from "next";
import {
  ChefHat,
  ShieldCheck,
} from "lucide-react";

import LoginForm from "./login-form";

export const metadata: Metadata = {
  title: "Sign In | Restaurant GPP",
  description: "Restaurant GPP Management System",
};

export default function LoginPage() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-[#f4f7f5] px-4 py-10">
      <div className="w-full max-w-md">
        {/* Logo */}
        <div className="mb-8 flex flex-col items-center text-center">
          <div className="flex h-17 w-17 items-center justify-center rounded-2xl bg-emerald-800 text-white shadow-lg shadow-emerald-900/10">
            <ChefHat size={34} strokeWidth={2} />
          </div>

          <h1 className="mt-5 text-3xl font-bold tracking-tight text-emerald-950">
            Restaurant GPP
          </h1>

          <p className="mt-2 text-sm text-slate-500">
            Restaurant Management System
          </p>
        </div>

        {/* Login Card */}
        <div className="rounded-3xl border border-slate-200 bg-white p-6 shadow-xl shadow-slate-900/5 sm:p-9">
          <div className="mb-7">
            <h2 className="text-2xl font-bold text-slate-900">
              Welcome back
            </h2>

            <p className="mt-2 text-sm leading-6 text-slate-500">
              Sign in to access your restaurant
              management dashboard.
            </p>
          </div>

          <LoginForm />

          <div className="mt-7 flex items-center justify-center gap-2 border-t border-slate-100 pt-6 text-xs text-slate-400">
            <ShieldCheck size={15} />
            Secure staff access
          </div>
        </div>

        <p className="mt-8 text-center text-xs text-slate-400">
          Restaurant GPP Management System
        </p>
      </div>
    </div>
  );
}
