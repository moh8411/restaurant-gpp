"use client";
import { useEffect, useRef, useState } from "react";
import { Maximize2, Minimize2 } from "lucide-react";

export function TableFocus({ iconOnly = false }: { iconOnly?: boolean }) {
  const [open, setOpen] = useState(false);
  const trigger = useRef<HTMLButtonElement>(null);
  const label = open ? "Exit focus" : "Focus table";
  useEffect(() => {
    if (!open) return;
    const button = trigger.current;
    const panel = button?.closest<HTMLElement>("[data-focus-area]");
    if (!panel) return;
    const before = window.scrollY;
    panel.dataset.expandedPanel = "true";
    const move = (top: number) => window.scrollTo({ top, behavior: "instant" });
    move(0);
    function escape(event: KeyboardEvent) {
      if (event.key === "Escape" && !document.querySelector("dialog[open]") && !event.defaultPrevented) {
        setOpen(false);
        button?.focus({ preventScroll: true });
      }
    }
    document.addEventListener("keydown", escape);
    return () => {
      document.removeEventListener("keydown", escape);
      delete panel.dataset.expandedPanel;
      move(before);
    };
  }, [open]);
  const Icon = open ? Minimize2 : Maximize2;
  return (
    <button
      ref={trigger}
      type="button"
      aria-label={label}
      title={open ? "Exit focus (Esc)" : label}
      aria-pressed={open}
      className="work-button focus-toggle"
      onClick={() => setOpen(!open)}
    >
      <Icon size={16} />
      {!iconOnly && label}
    </button>
  );
}
