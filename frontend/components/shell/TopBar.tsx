"use client";

import { Layers, Moon, PanelLeft, Search, Sun, UserRound } from "lucide-react";
import { useWorkspace } from "@/lib/workspace-store";
import { CustomSelect } from "@/components/ui/CustomSelect";
import { Kbd } from "@/components/ui/Kbd";
import { WorkstationMode } from "@/components/shell/NavRail";
import { cx } from "@/lib/cx";

export function TopBar({
  mode,
  explorerOpen,
  onToggleExplorer,
  onOpenCommand,
  onOpenAccount,
}: {
  mode: WorkstationMode;
  explorerOpen: boolean;
  onToggleExplorer: () => void;
  onOpenCommand: () => void;
  onOpenAccount: (x: number, y: number) => void;
}) {
  const {
    environments,
    activeEnv,
    activeEnvId,
    setActiveEnvId,
    activeDirty,
    settings,
    toggleTheme,
    sseStatus,
    session,
    workspaces,
    activeWorkspaceId,
    workspacePersistence,
    switchWorkspace,
  } = useWorkspace();
  const initials = session?.user.name
    .split(" ")
    .map((part) => part[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();
  const dark = settings.theme === "dark";
  const goTheme = (next: "dark" | "light") => {
    if (settings.theme !== next) toggleTheme();
  };

  return (
    <header className="flex h-full shrink-0 items-center gap-3 border-b border-[var(--border-default)] bg-[var(--bg-surface)] px-3 sm:gap-[17px] sm:px-[17px]">
      {/* Left: explorer toggle + brand */}
      <div className="flex min-w-0 items-center gap-3">
        <button
          type="button"
          onClick={onToggleExplorer}
          className={cx(
            "flex h-7 w-7 shrink-0 items-center justify-center rounded-[4px] transition-colors",
            explorerOpen
              ? "bg-[var(--bg-active)] text-[var(--accent-ink)]"
              : "text-[var(--text-muted)] hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)]"
          )}
          aria-label="Toggle collections"
          data-tip="Toggle collections"
          data-tip-pos="bottom"
        >
          <PanelLeft size={15} />
        </button>

        <div className="flex min-w-0 items-center gap-[9px]">
          <span className="relay-brand-mark" aria-hidden="true">
            <i />
            <i />
            <i />
          </span>
          <span className="font-display text-[19px] font-bold leading-none tracking-[-0.065em] text-[var(--text-primary)]">
            RELAY
          </span>
          {mode === "workbench" && activeDirty && (
            <span
              className="hidden shrink-0 items-center gap-1 rounded-[3px] border border-[var(--border-subtle)] px-1.5 py-[1px] font-mono text-[9px] uppercase tracking-[0.08em] text-[var(--semantic-warning)] sm:inline-flex"
              data-tip="Unsaved draft"
            >
              <span className="h-1 w-1 rounded-full bg-[var(--semantic-warning)]" />
              draft
            </span>
          )}
        </div>
      </div>

      {/* Center: global search (opens the command palette) */}
      <button
        type="button"
        onClick={onOpenCommand}
        className="mx-auto hidden h-[35px] min-w-[120px] max-w-[430px] flex-1 items-center gap-[9px] rounded-[6px] border border-[var(--border-default)] bg-[var(--bg-app)] px-2.5 text-[var(--text-muted)] transition-colors hover:border-[var(--border-strong)] hover:text-[var(--text-secondary)] sm:flex"
        aria-label="Open command palette"
      >
        <Search size={15} className="shrink-0" strokeWidth={1.7} />
        <span className="min-w-0 flex-1 truncate text-left text-[11px] text-[var(--text-faint)]">
          Search requests, collections, or commands…
        </span>
        <Kbd>⌘K</Kbd>
      </button>

      {/* Right: stream status, environment, theme switch, avatar */}
      <div className="flex shrink-0 items-center gap-2 sm:gap-[9px]">
        <button
          type="button"
          onClick={onOpenCommand}
          className="flex h-[30px] w-[30px] items-center justify-center rounded-[5px] text-[var(--text-muted)] transition-colors hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)] sm:hidden"
          aria-label="Open command palette"
        >
          <Search size={15} />
        </button>

        <div
          className="hidden items-center gap-1.5 xl:flex"
          data-tip={`SSE ${sseStatus}`}
          data-tip-pos="bottom"
        >
          <span
            className={cx(
              "h-[5px] w-[5px] rounded-full",
              sseStatus === "live" && "pulse-dot"
            )}
            style={{
              background:
                sseStatus === "live"
                  ? "var(--semantic-success)"
                  : sseStatus === "connecting" || sseStatus === "reconnecting"
                  ? "var(--semantic-warning)"
                  : "var(--text-faint)",
            }}
          />
          <span className="font-mono text-[9px] uppercase tracking-[0.12em] text-[var(--text-faint)]">
            {sseStatus === "live" ? "stream live" : sseStatus}
          </span>
        </div>

        <div className="hidden h-[34px] items-center rounded-[6px] border border-[var(--border-default)] bg-[var(--bg-elevated)] px-[9px] lg:flex">
          <CustomSelect
            value={activeWorkspaceId ?? ""}
            onChange={(id) => void switchWorkspace(id)}
            ariaLabel="Active workspace"
            width={210}
            options={workspaces.map((workspace) => ({
              value: workspace.id,
              label: workspace.name,
              description:
                workspace.id === activeWorkspaceId
                  ? workspacePersistence === "saving"
                    ? "syncing…"
                    : workspacePersistence === "error"
                    ? "sync error"
                    : session?.mode === "local"
                    ? "browser only"
                    : "synced"
                  : workspace.description || "workspace",
              badge: workspace.id === activeWorkspaceId ? "active" : undefined,
            }))}
            icon={<Layers size={12} className="shrink-0 text-[var(--text-muted)]" />}
            triggerClassName="h-auto font-mono !text-[10px] uppercase tracking-[0.03em] text-[var(--text-primary)]"
            dense
          />
        </div>

        <div className="hidden h-[34px] items-center rounded-[6px] border border-[var(--border-default)] bg-[var(--bg-elevated)] px-[9px] md:flex">
          <CustomSelect
            value={activeEnvId}
            onChange={setActiveEnvId}
            ariaLabel="Active environment"
            width={210}
            options={environments.map((environment) => ({
              value: environment.id,
              label: environment.name,
              description: `${environment.variables.length} variables`,
              badge: environment.id === activeEnvId ? "active" : undefined,
            }))}
            icon={
              <span
                className="h-[7px] w-[7px] shrink-0 rounded-full"
                style={{
                  background: activeEnv?.color ?? "var(--semantic-success)",
                }}
              />
            }
            triggerClassName="h-auto font-mono !text-[10px] uppercase tracking-[0.03em] text-[var(--text-primary)]"
            dense
          />
        </div>

        <span className="hidden h-[22px] w-px bg-[var(--border-default)] md:block" />

        <div
          className="hidden h-8 items-center gap-0.5 rounded-[6px] border border-[var(--border-default)] bg-[var(--bg-app)] p-[3px] sm:inline-flex"
          role="group"
          aria-label="Theme"
        >
          <button
            type="button"
            aria-label="Dark theme"
            aria-pressed={dark}
            onClick={() => goTheme("dark")}
            className={cx(
              "flex h-6 items-center gap-1.5 rounded-[4px] px-2 text-[10px] font-medium transition-colors",
              dark
                ? "bg-[var(--bg-soft)] text-[var(--text-primary)] shadow-[inset_0_0_0_1px_var(--border-subtle)]"
                : "text-[var(--text-muted)] hover:text-[var(--text-secondary)]"
            )}
          >
            <Moon size={12} /> Dark
          </button>
          <button
            type="button"
            aria-label="Light theme"
            aria-pressed={!dark}
            onClick={() => goTheme("light")}
            className={cx(
              "flex h-6 items-center gap-1.5 rounded-[4px] px-2 text-[10px] font-medium transition-colors",
              !dark
                ? "bg-[var(--bg-soft)] text-[var(--text-primary)] shadow-[inset_0_0_0_1px_var(--border-subtle)]"
                : "text-[var(--text-muted)] hover:text-[var(--text-secondary)]"
            )}
          >
            <Sun size={12} /> Light
          </button>
        </div>

        <button
          type="button"
          onClick={(event) => {
            const rect = event.currentTarget.getBoundingClientRect();
            onOpenAccount(rect.right - 236, rect.bottom + 6);
          }}
          className="relative flex h-[29px] w-[29px] shrink-0 items-center justify-center rounded-full border border-[var(--border-strong)] bg-[var(--bg-soft)] font-display text-[10px] font-bold text-[var(--text-primary)] transition-colors hover:border-[var(--border-accent)]"
          aria-label="Operator menu"
        >
          {initials || <UserRound size={13} />}
          <span className="absolute bottom-0 right-0 h-1.5 w-1.5 rounded-full bg-[var(--semantic-success)] ring-2 ring-[var(--bg-surface)]" />
        </button>
      </div>
    </header>
  );
}
