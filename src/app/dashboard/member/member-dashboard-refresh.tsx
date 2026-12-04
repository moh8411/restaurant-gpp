"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";

// Keeps the selected meal and saved counts current without a page reload.
export function MemberDashboardRefresh({ nextWindowAt }: { nextWindowAt: number }) {
  const router = useRouter();

  useEffect(() => {
    const refreshWhenVisible = () => {
      if (document.visibilityState === "visible") {
        router.refresh();
      }
    };

    const timer = window.setInterval(refreshWhenVisible, 60_000);
    const windowTimer = window.setTimeout(refreshWhenVisible, Math.max(0, nextWindowAt - Date.now()) + 150);
    document.addEventListener("visibilitychange", refreshWhenVisible);

    return () => {
      window.clearInterval(timer);
      window.clearTimeout(windowTimer);
      document.removeEventListener("visibilitychange", refreshWhenVisible);
    };
  }, [nextWindowAt, router]);

  return null;
}
