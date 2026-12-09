"use client";

import type { ReactNode } from "react";
import {
  Command,
  History,
  Layers,
  LayoutGrid,
  Moon,
  Settings,
  Share2,
  Sun,
} from "lucide-react";
import { useWorkspace } from "@/lib/workspace-store";
import { cx } from "@/lib/cx";

export type WorkstationMode =
  | "workbench"
  | "webhooks"
  | "environments"
  | "history"
  | "settings";

export const MODES: {
  id: WorkstationMode;
  label: string;
  code: string;
  icon: ReactNode;
}[] = [
  {
    id: "workbench",
    label: "API Workbench",
    code: "01",
    icon: <LayoutGrid size={18} strokeWidth={1.65} />,
  },
  {
    id: "webhooks",
    label: "Webhook Ingress",
    code: "02",
    icon: <Share2 size={18} strokeWidth={1.65} />,
  },
  {
    id: "environments",
    label: "Environment Matrix",
    code: "03",
    icon: <Layers size={18} strokeWidth={1.65} />,
  },
  {
    id: "history",
    label: "Execution Ledger",
    code: "04",
    icon: <History size={18} strokeWidth={1.65} />,
  },
];

const RAIL_ORDER: WorkstationMode[] = [
  "workbench",
  "history",
  "environments",
  "webhooks",
];

export function NavRail({
  mode,
  onModeChange,
}: {
  mode: WorkstationMode;
  onModeChange: (mode: WorkstationMode) => void;
  onOpenCommand: () => void;
  onOpenAccount: (x: number, y: number) => void;
}) {
  const railItemClass = (active: boolean) =>
    cx(
      "relative grid h-[38px] w-[39px] place-items-center rounded-[5px] transition-colors",
      active
        ? "bg-[color-mix(in_srgb,var(--accent)_13%,transparent)] text-[var(--accent-ink)]"
        : "text-[var(--text-muted)] hover:bg-[var(--bg-soft)] hover:text-[var(--text-primary)]"
    );

  return (
    <nav
      aria-label="Primary navigation"
      className="hidden w-[58px] shrink-0 flex-col items-center gap-2 border-r border-[var(--border-default)] bg-[var(--bg-surface)] px-[7px] py-[13px] md:flex"
    >
      <button
        type="button"
        onClick={() => onModeChange("workbench")}
        className="grid h-[38px] w-[39px] place-items-center rounded-[5px] transition-colors hover:bg-[var(--bg-soft)]"
        aria-label="Relay workbench"
        data-tip="Relay / API Instrument"
        data-tip-pos="right"
      >
        <span className="relay-brand-mark scale-[0.82]" aria-hidden="true">
          <i />
          <i />
          <i />
        </span>
      </button>

      {RAIL_ORDER.map((id) => {
        const item = MODES.find((candidate) => candidate.id === id);
        if (!item) return null;
        const active = mode === item.id;
        return (
          <button
            key={item.id}
            type="button"
            onClick={() => onModeChange(item.id)}
            className={railItemClass(active)}
            aria-label={item.label}
            aria-current={active ? "page" : undefined}
            data-tip={item.label}
            data-tip-pos="right"
          >
            {active && (
              <span className="absolute -left-[7px] top-1/2 h-5 w-[2px] -translate-y-1/2 rounded-r bg-[var(--accent)]" />
            )}
            {item.icon}
          </button>
        );
      })}

      <span className="flex-1" />

      <button
        type="button"
        onClick={() => onModeChange("settings")}
        className={railItemClass(mode === "settings")}
        aria-label="Settings"
        aria-current={mode === "settings" ? "page" : undefined}
        data-tip="Settings"
        data-tip-pos="right"
      >
        {mode === "settings" && (
          <span className="absolute -left-[7px] top-1/2 h-5 w-[2px] -translate-y-1/2 rounded-r bg-[var(--accent)]" />
        )}
        <Settings size={18} strokeWidth={1.65} />
      </button>
    </nav>
  );
}

export function MobileNav({
  mode,
  onModeChange,
  onOpenCommand,
}: {
  mode: WorkstationMode;
  onModeChange: (mode: WorkstationMode) => void;
  onOpenCommand: () => void;
}) {
  const { settings, toggleTheme } = useWorkspace();
  const dark = settings.theme === "dark";
  return (
    <nav
      aria-label="Mobile navigation"
      className="fixed bottom-0 left-0 right-0 z-40 flex h-[56px] items-stretch border-t border-[var(--border-default)] bg-[color-mix(in_srgb,var(--bg-secondary)_92%,transparent)] backdrop-blur-md md:hidden"
    >
      {MODES.slice(0, 4).map((item) => {
        const active = mode === item.id;
        const shortLabel =
          item.id === "workbench"
            ? "Bench"
            : item.id === "webhooks"
            ? "Hooks"
            : item.id === "environments"
            ? "Envs"
            : "Ledger";
        return (
          <button
            key={item.id}
            type="button"
            onClick={() => onModeChange(item.id)}
            className={cx(
              "relative flex min-w-0 flex-1 flex-col items-center justify-center gap-1 px-0.5 text-[9px] font-medium transition-colors",
              active
                ? "text-[var(--accent-ink)]"
                : "text-[var(--text-muted)]"
            )}
            aria-label={item.label}
            aria-current={active ? "page" : undefined}
          >
            {active && (
              <span className="absolute top-0 left-1/2 h-[2px] w-7 -translate-x-1/2 rounded-b bg-[var(--accent)]" />
            )}
            {item.icon}
            <span className="w-full truncate px-0.5 text-center">{shortLabel}</span>
          </button>
        );
      })}
      <button
        type="button"
        onClick={onOpenCommand}
        className="flex min-w-0 flex-1 flex-col items-center justify-center gap-1 px-0.5 text-[9px] font-medium text-[var(--text-muted)]"
        aria-label="Command palette"
      >
        <Command size={17} strokeWidth={1.7} />
        <span className="w-full truncate px-0.5 text-center">Cmd</span>
      </button>
      <button
        type="button"
        onClick={toggleTheme}
        className="flex w-[48px] items-center justify-center text-[var(--text-muted)]"
        aria-label="Toggle theme"
      >
        {dark ? <Sun size={15} /> : <Moon size={15} />}
      </button>
    </nav>
  );
}
