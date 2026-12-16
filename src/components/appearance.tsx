"use client";

import { createContext, useContext, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { usePathname } from "next/navigation";
import { Check, Monitor, Moon, Sun, X } from "lucide-react";

const options = {
  theme: ["light", "dark", "system"],
  view: ["overview", "operations"],
  rail: ["auto", "full", "small"],
  density: ["comfortable", "compact"],
  text: ["standard", "large"],
  motion: ["system", "reduced"],
  accent: ["auto", "teal", "blue", "amber"],
} as const;
type Choices = { [K in keyof typeof options]: (typeof options)[K][number] };
const defaults: Choices = {
  theme: "light",
  view: "overview",
  rail: "auto",
  density: "comfortable",
  text: "standard",
  motion: "system",
  accent: "auto",
};
function readPreferences(key: string): Choices {
  const result = { ...defaults };
  try {
    const saved = JSON.parse(localStorage.getItem(key) || "{}");
    for (const [name, values] of Object.entries(options)) {
      if ((values as readonly string[]).includes(saved[name])) Object.assign(result, { [name]: saved[name] });
    }
  } catch {
    /* Private browsing or a damaged preference should not interrupt work. */
  }
  return result;
}
type Preferences = {
  settings: Choices;
  dark: boolean;
  collapsed: boolean;
  enterprise: boolean;
  local: boolean;
  update: (value: Partial<Choices>) => void;
};
const AppearanceContext = createContext<Preferences | null>(null);
export function useAppearance() {
  const context = useContext(AppearanceContext);
  if (!context) throw new Error("Missing appearance provider");
  return context;
}
export function WorkspaceFrame({
  account,
  admin,
  children,
}: {
  account: string;
  admin: boolean;
  children: ReactNode;
}) {
  const path = usePathname();
  const key = "gpp-appearance-v1/" + account;
  const [settings, setSettings] = useState<Choices>(defaults);
  const [night, setNight] = useState(false);
  const [local, setLocal] = useState(true);
  useLayoutEffect(() => {
    const mode = matchMedia("(prefers-color-scheme: dark)");
    const sync = () => setNight(mode.matches);
    function restore() {
      setSettings(readPreferences(key));
    }
    function storage(event: StorageEvent) {
      if (event.key === key || event.key === null) restore();
    }
    // Hydrate browser-only preferences after the server render.
    restore();
    sync();
    mode.addEventListener("change", sync);
    window.addEventListener("storage", storage);
    return () => {
      mode.removeEventListener("change", sync);
      window.removeEventListener("storage", storage);
    };
  }, [key]);
  function update(changes: Partial<Choices>) {
    const next = { ...settings, ...changes };
    setSettings(next);
    try {
      localStorage.setItem(key, JSON.stringify(next));
      setLocal(true);
    } catch {
      setLocal(false);
    }
  }
  const dark = settings.theme === "system" ? night : settings.theme === "dark";
  const collapsed = settings.rail === "auto" ? dark : settings.rail === "small";
  const enterprise =
    path === "/dashboard"
      ? settings.view === "operations"
      : !["/dashboard/member", "/dashboard/more"].includes(path);
  useLayoutEffect(() => {
    const root = document.documentElement;
    const meta = document.querySelector<HTMLMetaElement>('meta[name="theme-color"]');
    const base = meta?.content;
    root.dataset.theme = dark ? "dark" : "light";
    root.dataset.rail = collapsed ? "small" : "full";
    root.dataset.motion = settings.motion;
    root.dataset.type = settings.text;
    if (meta) meta.content = dark ? "#0c1325" : enterprise ? "#242629" : "#f3f6f4";
    return () => {
      delete root.dataset.theme;
      delete root.dataset.rail;
      delete root.dataset.motion;
      delete root.dataset.type;
      if (meta && base) meta.content = base;
    };
  }, [dark, collapsed, enterprise, settings.motion, settings.text]);
  return (
    <AppearanceContext.Provider value={{ settings, dark, collapsed, enterprise, update, local }}>
      <div
        className="workspace"
        data-layout={enterprise ? "operations" : "overview"}
        data-accent={settings.accent}
        data-density={settings.density}
      >
        {children}
        <AppearanceDialog admin={admin} />
      </div>
    </AppearanceContext.Provider>
  );
}

function AppearanceDialog({ admin }: { admin: boolean }) {
  const panel = useRef<HTMLDialogElement>(null);
  const { settings, update, local } = useAppearance();
  function choices<K extends keyof Choices>(key: K, label: string, names: readonly string[]) {
    return (
      <fieldset key={key}>
        <legend>{label}</legend>
        <div className="option-list">
          {options[key].map((choice, index) => {
            const active = settings[key] === choice;
            const Icon = key === "theme" ? [Sun, Moon, Monitor][index] : undefined;
            return (
              <button
                key={choice}
                type="button"
                aria-pressed={active}
                onClick={() => update({ [key]: choice })}
              >
                {Icon && <Icon size={17} />}
                {key === "accent" && <i data-swatch={choice} />}
                {names[index]}
              </button>
            );
          })}
        </div>
      </fieldset>
    );
  }
  return (
    <>
      <dialog
        id="workspace-appearance"
        ref={panel}
        aria-label="Appearance"
        className="appearance-panel"
        onClick={(e) => {
          if (e.target === panel.current) panel.current.close();
        }}
      >
        <section>
          <header>
            <h2>Appearance</h2>
            <button type="button" aria-label="Close appearance" onClick={() => panel.current?.close()}>
              <X size={20} />
            </button>
          </header>
          <p>
            {local
              ? "Preferences for your account on this browser."
              : "Storage is disabled. Changes last for this session."}
          </p>
          {choices("theme", "Theme", ["Light", "Dark", "System"])}
          {admin && choices("view", "Dashboard layout", ["Overview", "Operations"])}
          {choices("accent", "Accent", ["Auto", "Teal", "Blue", "Amber"])}
          {choices("rail", "Overview sidebar", ["Auto", "Full", "Icons"])}
          {choices("density", "Table density", ["Comfortable", "Compact"])}
          {choices("text", "Text size", ["Standard", "Large"])}
          {choices("motion", "Animations", ["System", "Reduced"])}
          <footer>
            <button className="work-button" type="button" onClick={() => update(defaults)}>
              Reset
            </button>
            <button className="work-button work-primary" type="button" onClick={() => panel.current?.close()}>
              <Check size={16} />
              Done
            </button>
          </footer>
        </section>
      </dialog>
    </>
  );
}
