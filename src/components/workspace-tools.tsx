"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { Bell, ChevronRight, Moon, Sun, PanelLeft, X } from "lucide-react";
import { fetchAlerts } from "@/app/dashboard/insights/actions";
import type { Alert } from "@/app/dashboard/insights/alerts";

function preference(key: string, value?: string) {
  const root = document.documentElement;
  try {
    if (value) localStorage.setItem("gpp-" + key, value);
    else value = localStorage.getItem("gpp-" + key) ?? undefined;
  } catch {
    /* The active view still works when storage is disabled. */
  }
  if (value) root.dataset[key] = value;
}

export function WorkspaceTools({ admin, desktop = false }: { admin: boolean; desktop?: boolean }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [alerts, setAlerts] = useState<Alert[] | null>(null);
  const [error, setError] = useState(false);
  useEffect(() => {
    preference("theme");
    preference("rail");
  }, []);
  async function open() {
    dialog.current?.showModal();
    setAlerts(null);
    setError(false);
    try {
      setAlerts(await fetchAlerts());
    } catch {
      setError(true);
    }
  }
  return (
    <div className="workspace-tools">
      {desktop && (
        <button
          type="button"
          aria-label="Toggle sidebar"
          title="Toggle sidebar"
          onClick={() =>
            preference("rail", document.documentElement.dataset.rail === "small" ? "full" : "small")
          }
        >
          <PanelLeft />
        </button>
      )}
      <button
        type="button"
        aria-label="Switch light or dark theme"
        title="Switch theme"
        onClick={() =>
          preference("theme", document.documentElement.dataset.theme === "dark" ? "light" : "dark")
        }
      >
        <Moon className="moon" />
        <Sun className="sun" />
      </button>
      {admin && (
        <>
          <button type="button" aria-label="Notifications" title="Notifications" onClick={open}>
            <Bell />
          </button>
          <dialog
            className="quick-find notices"
            aria-label="Notifications"
            ref={dialog}
            onClick={(e) => {
              if (e.target === dialog.current) dialog.current.close();
            }}
          >
            <header>
              <Bell size={18} />
              <h2>Notifications</h2>
              <button aria-label="Close notifications" onClick={() => dialog.current?.close()}>
                <X size={20} />
              </button>
            </header>
            <div>
              {error ? (
                <p role="alert">Could not refresh notifications.</p>
              ) : !alerts ? (
                <p role="status">Checking records…</p>
              ) : !alerts.length ? (
                <p>All caught up.</p>
              ) : (
                alerts.map((item) => (
                  <Link key={item.key} href={item.href} onClick={() => dialog.current?.close()}>
                    <span>
                      <strong>{item.label}</strong>
                      <bdi>{item.text}</bdi>
                    </span>
                    <ChevronRight size={17} />
                  </Link>
                ))
              )}
            </div>
          </dialog>
        </>
      )}
    </div>
  );
}
