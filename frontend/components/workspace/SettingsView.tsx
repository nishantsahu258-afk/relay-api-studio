"use client";

import { useRef, useState } from "react";
import {
  ArrowDownToLine,
  ArrowUpFromLine,
  Boxes,
  Command,
  Database,
  Download,
  ExternalLink,
  FileJson,
  Globe2,
  HardDrive,
  KeyRound,
  LogOut,
  Monitor,
  Moon,
  Pencil,
  Plus,
  RotateCcw,
  ShieldCheck,
  Sun,
  Terminal,
  Trash2,
  UserRound,
} from "lucide-react";
import { API_BASE_URL, STORAGE_KEYS } from "@/lib/constants";
import { useWorkspace } from "@/lib/workspace-store";
import { removeStorage } from "@/lib/storage";
import {
  buildWorkspaceExport,
  downloadTextFile,
} from "@/lib/export";
import { formatBytes } from "@/lib/interpolation";
import { Segmented } from "@/components/ui/Segmented";
import { Button } from "@/components/ui/Button";
import { ConfirmDialog, PromptDialog } from "@/components/ui/Dialogs";
import { cx } from "@/lib/cx";

const SHORTCUTS = [
  { keys: "⌘ K", label: "Open command palette" },
  { keys: "⌘ ↵", label: "Send active request" },
  { keys: "⌘ S", label: "Save active request" },
  { keys: "⌘ B", label: "Toggle collections" },
  { keys: "⌘ E", label: "Focus the URL editor" },
  { keys: "Esc", label: "Close overlay or dismiss menu" },
];

export function SettingsView() {
  const {
    settings,
    setTheme,
    setDensity,
    setSplit,
    setExplorerOpen,
    session,
    logout,
    collections,
    environments,
    activeEnvId,
    activeEnv,
    importWorkspace,
    openExport,
    history,
    webhookEvents,
    tabs,
    notify,
    workspaces,
    activeWorkspaceId,
    activeWorkspaceName,
    workspacePersistence,
    switchWorkspace,
    createWorkspace,
    renameWorkspace,
    deleteWorkspace,
    endpoints,
    activeEndpointId,
  } = useWorkspace();

  const [confirmReset, setConfirmReset] = useState(false);
  const [importError, setImportError] = useState("");
  const [workspacePrompt, setWorkspacePrompt] = useState<"new" | "rename" | null>(
    null
  );
  const [workspaceToDelete, setWorkspaceToDelete] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  const storageBytes = (() => {
    try {
      const raw = Object.values(STORAGE_KEYS)
        .map((key) => window.localStorage.getItem(key) ?? "")
        .join("");
      return new Blob([raw]).size;
    } catch {
      return 0;
    }
  })();

  const requestCount = collections.reduce(
    (sum, collection) => sum + collection.requests.length,
    0
  );
  const variableCount = environments.reduce(
    (sum, environment) => sum + environment.variables.length,
    0
  );

  const exportWorkspace = () => {
    const payload = buildWorkspaceExport(
      collections,
      environments,
      activeEnvId,
      true
    );
    downloadTextFile(payload.filename, payload.content);
    notify("success", "Workspace exported with secrets redacted");
  };

  const readImport = async (file: File) => {
    setImportError("");
    try {
      const text = await file.text();
      const parsed = JSON.parse(text);
      const ok = importWorkspace(parsed);
      if (!ok) setImportError("The file did not contain a valid Relay workspace.");
    } catch {
      setImportError("That file could not be parsed as JSON.");
    }
  };

  const initials = session?.user.name
    .split(" ")
    .map((part) => part[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();

  return (
    <div className="h-full w-full overflow-y-auto">
      <div className="border-b border-[var(--border-subtle)] bg-[var(--bg-secondary)] px-4 py-4 lg:px-8">
        <div className="mx-auto max-w-[1040px]">
          <h1 className="font-display text-[24px] font-semibold tracking-[-0.03em] text-[var(--text-primary)]">
            Calibration
          </h1>
          <p className="mt-1 max-w-[620px] text-[12.5px] leading-relaxed text-[var(--text-muted)]">
            Appearance, persistence and session controls. Remote sessions sync
            workspaces to MongoDB through the Relay API; demo sessions stay in
            this browser.
          </p>
        </div>
      </div>

      <div className="mx-auto max-w-[1040px] space-y-5 px-4 py-5 lg:px-8">
        <section className="grid gap-4 lg:grid-cols-2">
          <div className="rounded-[7px] border border-[var(--border-subtle)] bg-[var(--bg-surface)]">
            <div className="flex items-center gap-2 border-b border-[var(--border-subtle)] px-4 py-2.5">
              <Monitor size={14} className="text-[var(--accent-ink)]" />
              <span className="font-display text-[13px] font-semibold tracking-[-0.01em]">
                Appearance
              </span>
            </div>
            <div className="space-y-3.5 p-4">
              <div className="flex items-center justify-between gap-4">
                <div>
                  <div className="text-[12.5px] font-medium text-[var(--text-primary)]">
                    Surface
                  </div>
                  <div className="mt-0.5 text-[11px] text-[var(--text-muted)]">
                    Ink or paper. Both keep the chartreuse signal.
                  </div>
                </div>
                <Segmented
                  value={settings.theme}
                  onChange={setTheme}
                  ariaLabel="Theme"
                  options={[
                    {
                      value: "dark",
                      label: "Ink",
                      icon: <Moon size={11} />,
                    },
                    {
                      value: "light",
                      label: "Paper",
                      icon: <Sun size={11} />,
                    },
                  ]}
                />
              </div>
              <div className="h-px bg-[var(--border-subtle)]" />
              <div className="flex items-center justify-between gap-4">
                <div>
                  <div className="text-[12.5px] font-medium text-[var(--text-primary)]">
                    Density
                  </div>
                  <div className="mt-0.5 text-[11px] text-[var(--text-muted)]">
                    Compact is tuned for long collections.
                  </div>
                </div>
                <Segmented
                  value={settings.density}
                  onChange={setDensity}
                  ariaLabel="Density"
                  options={[
                    { value: "comfortable", label: "Comfortable" },
                    { value: "compact", label: "Compact" },
                  ]}
                />
              </div>
              <div className="h-px bg-[var(--border-subtle)]" />
              <div>
                <div className="mb-2 flex items-center justify-between">
                  <div className="text-[12.5px] font-medium text-[var(--text-primary)]">
                    Request / response split
                  </div>
                  <span className="font-mono text-[10.5px] text-[var(--text-muted)]">
                    {Math.round(settings.split)} / {Math.round(100 - settings.split)}
                  </span>
                </div>
                <input
                  type="range"
                  min={30}
                  max={76}
                  step={1}
                  value={settings.split}
                  onChange={(event) => setSplit(Number(event.target.value))}
                  aria-label="Request and response split"
                  className="relay-range"
                />
              </div>
              <div className="h-px bg-[var(--border-subtle)]" />
              <div className="flex items-center justify-between gap-4">
                <div>
                  <div className="text-[12.5px] font-medium text-[var(--text-primary)]">
                    Collections panel
                  </div>
                  <div className="mt-0.5 text-[11px] text-[var(--text-muted)]">
                    Keep the explorer docked beside the workbench.
                  </div>
                </div>
                <button
                  type="button"
                  role="switch"
                  aria-checked={settings.explorerOpen}
                  aria-label="Collections panel"
                  onClick={() => setExplorerOpen(!settings.explorerOpen)}
                  className={cx(
                    "relative h-[19px] w-[34px] rounded-full p-[2px] transition-colors",
                    settings.explorerOpen
                      ? "bg-[var(--accent)]"
                      : "border border-[var(--border-default)] bg-[var(--bg-elevated)]"
                  )}
                >
                  <span
                    className={cx(
                      "block h-[14px] w-[14px] rounded-full transition-transform",
                      settings.explorerOpen
                        ? "translate-x-[15px] bg-[var(--accent-foreground)]"
                        : "bg-[var(--text-muted)]"
                    )}
                  />
                </button>
              </div>
            </div>
          </div>

          <div className="rounded-[7px] border border-[var(--border-subtle)] bg-[var(--bg-surface)]">
            <div className="flex items-center gap-2 border-b border-[var(--border-subtle)] px-4 py-2.5">
              <UserRound size={14} className="text-[var(--accent-ink)]" />
              <span className="font-display text-[13px] font-semibold tracking-[-0.01em]">
                Operator session
              </span>
              <span
                className={cx(
                  "ml-auto rounded-[3px] border px-1.5 py-[1px] font-mono text-[8.5px] uppercase tracking-[0.08em]",
                  session?.mode === "remote"
                    ? "border-[color-mix(in_srgb,var(--semantic-success)_28%,transparent)] text-[var(--semantic-success)]"
                    : "border-[color-mix(in_srgb,var(--semantic-warning)_28%,transparent)] text-[var(--semantic-warning)]"
                )}
              >
                {session?.mode ?? "offline"}
              </span>
            </div>
            <div className="p-4">
              <div className="flex items-center gap-3">
                <div className="flex h-11 w-11 items-center justify-center rounded-full border border-[var(--border-default)] bg-[var(--bg-elevated)] font-display text-[13px] font-semibold text-[var(--text-secondary)]">
                  {initials || <UserRound size={16} />}
                </div>
                <div className="min-w-0">
                  <div className="truncate font-display text-[14px] font-semibold">
                    {session?.user.name ?? "Local operator"}
                  </div>
                  <div className="truncate font-mono text-[10.5px] text-[var(--text-muted)]">
                    {session?.user.email ?? "no session"}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={logout}
                  className="ml-auto flex items-center gap-1.5 rounded-[4px] border border-[var(--border-default)] px-2 py-1.5 text-[11px] text-[var(--text-secondary)] transition-colors hover:border-[color-mix(in_srgb,var(--semantic-error)_35%,transparent)] hover:text-[var(--semantic-error)]"
                >
                  <LogOut size={11} /> Sign out
                </button>
              </div>
              <div className="mt-3.5 space-y-2 font-mono text-[10.5px]">
                <div className="flex items-center justify-between gap-4">
                  <span className="text-[var(--text-faint)]">token</span>
                  <span className="flex min-w-0 items-center gap-1.5 text-[var(--text-secondary)]">
                    <KeyRound size={10} className="shrink-0 text-[var(--text-faint)]" />
                    <span className="truncate">
                      {session?.token
                        ? `${session.token.slice(0, 12)}…${session.token.slice(-4)}`
                        : "—"}
                    </span>
                  </span>
                </div>
                <div className="flex items-center justify-between gap-4">
                  <span className="text-[var(--text-faint)]">proxy</span>
                  <span className="truncate text-[var(--text-secondary)]">
                    {API_BASE_URL}
                  </span>
                </div>
                <div className="flex items-center justify-between gap-4">
                  <span className="text-[var(--text-faint)]">auth</span>
                  <span className="text-[var(--text-secondary)]">
                    JWT · seven-day local fallback
                  </span>
                </div>
              </div>
            </div>
          </div>
        </section>

        <section className="rounded-[7px] border border-[var(--border-subtle)] bg-[var(--bg-surface)]">
          <div className="flex items-center gap-2 border-b border-[var(--border-subtle)] px-4 py-2.5">
            <Boxes size={14} className="text-[var(--accent-ink)]" />
            <span className="font-display text-[13px] font-semibold tracking-[-0.01em]">
              Workspaces
            </span>
            <span
              className={cx(
                "ml-auto rounded-[3px] border px-1.5 py-[1px] font-mono text-[8.5px] uppercase tracking-[0.08em]",
                workspacePersistence === "error"
                  ? "border-[color-mix(in_srgb,var(--semantic-error)_28%,transparent)] text-[var(--semantic-error)]"
                  : workspacePersistence === "local"
                  ? "border-[color-mix(in_srgb,var(--semantic-warning)_28%,transparent)] text-[var(--semantic-warning)]"
                  : "border-[color-mix(in_srgb,var(--semantic-success)_28%,transparent)] text-[var(--semantic-success)]"
              )}
            >
              {workspacePersistence}
            </span>
          </div>
          <div className="p-4">
            <div className="space-y-1.5">
              {workspaces.map((workspace) => {
                const active = workspace.id === activeWorkspaceId;
                return (
                  <div
                    key={workspace.id}
                    className={cx(
                      "flex items-center gap-2 rounded-[5px] border px-2.5 py-2",
                      active
                        ? "border-[var(--border-accent)] bg-[var(--bg-active)]"
                        : "border-[var(--border-subtle)] bg-[var(--bg-app)]"
                    )}
                  >
                    <span
                      className={cx(
                        "h-1.5 w-1.5 shrink-0 rounded-full",
                        active
                          ? "bg-[var(--accent)]"
                          : "bg-[var(--text-faint)]"
                      )}
                    />
                    <div className="min-w-0 flex-1">
                      <div className="truncate text-[12px] font-medium text-[var(--text-primary)]">
                        {workspace.name}
                        {workspace.isDefault && (
                          <span className="ml-2 rounded-[3px] border border-[var(--border-subtle)] px-1 font-mono text-[8px] uppercase tracking-[0.06em] text-[var(--text-faint)]">
                            default
                          </span>
                        )}
                      </div>
                      <div className="truncate font-mono text-[9.5px] text-[var(--text-faint)]">
                        {workspace.id === "local-workspace"
                          ? "browser only"
                          : workspace.description || "remote workspace"}
                      </div>
                    </div>
                    {!active && (
                      <button
                        type="button"
                        onClick={() => void switchWorkspace(workspace.id)}
                        className="rounded-[4px] border border-[var(--border-default)] px-2 py-1 text-[10px] text-[var(--text-secondary)] transition-colors hover:border-[var(--border-accent)] hover:text-[var(--accent-ink)]"
                      >
                        Switch
                      </button>
                    )}
                    {active && (
                      <span className="font-mono text-[9px] uppercase tracking-[0.08em] text-[var(--accent-ink)]">
                        active
                      </span>
                    )}
                    {session?.mode === "remote" && workspaces.length > 1 && (
                      <button
                        type="button"
                        onClick={() => setWorkspaceToDelete(workspace.id)}
                        aria-label={`Delete ${workspace.name}`}
                        className="text-[var(--text-faint)] transition-colors hover:text-[var(--semantic-error)]"
                      >
                        <Trash2 size={11} />
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
            <div className="mt-3 flex flex-wrap items-center gap-2">
              <Button
                variant="secondary"
                size="sm"
                icon={<Plus size={12} />}
                onClick={() => setWorkspacePrompt("new")}
              >
                New workspace
              </Button>
              <Button
                variant="secondary"
                size="sm"
                icon={<Pencil size={12} />}
                onClick={() => setWorkspacePrompt("rename")}
              >
                Rename “{activeWorkspaceName}”
              </Button>
            </div>
          </div>
        </section>

        <section className="rounded-[7px] border border-[var(--border-subtle)] bg-[var(--bg-surface)]">
          <div className="flex items-center gap-2 border-b border-[var(--border-subtle)] px-4 py-2.5">
            <Database size={14} className="text-[var(--accent-ink)]" />
            <span className="font-display text-[13px] font-semibold tracking-[-0.01em]">
              Persistence
            </span>
            <span className="ml-auto font-mono text-[9.5px] uppercase tracking-[0.1em] text-[var(--text-faint)]">
              localStorage · {formatBytes(storageBytes)}
            </span>
          </div>
          <div className="grid gap-4 p-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-4 lg:grid-cols-2">
              {[
                { label: "Collections", value: collections.length, icon: <Boxes size={11} /> },
                { label: "Requests", value: requestCount, icon: <FileJson size={11} /> },
                { label: "Environments", value: environments.length, icon: <Globe2 size={11} /> },
                { label: "Variables", value: variableCount, icon: <Terminal size={11} /> },
                { label: "Open tabs", value: tabs.length, icon: <Boxes size={11} /> },
                { label: "History", value: history.length, icon: <RotateCcw size={11} /> },
                { label: "Webhook events", value: webhookEvents.length, icon: <HardDrive size={11} /> },
                { label: "Endpoints", value: endpoints.length, icon: <Boxes size={11} /> },
                { label: "Active env", value: activeEnv?.name ?? "—", icon: <Globe2 size={11} /> },
              ].map((stat) => (
                <div
                  key={stat.label}
                  className="rounded-[5px] border border-[var(--border-subtle)] bg-[var(--bg-app)] px-2.5 py-2"
                >
                  <div className="flex items-center gap-1.5 font-mono text-[8.5px] uppercase tracking-[0.08em] text-[var(--text-faint)]">
                    {stat.icon}
                    {stat.label}
                  </div>
                  <div className="mt-1 truncate font-display text-[14px] font-semibold text-[var(--text-primary)]">
                    {stat.value}
                  </div>
                </div>
              ))}
            </div>

            <div className="space-y-2.5">
              <div className="flex flex-wrap items-center gap-2">
                <Button variant="secondary" size="sm" icon={<ArrowDownToLine size={12} />} onClick={exportWorkspace}>
                  Export workspace
                </Button>
                <Button
                  variant="secondary"
                  size="sm"
                  icon={<ArrowUpFromLine size={12} />}
                  onClick={() => fileRef.current?.click()}
                >
                  Import workspace
                </Button>
                <input
                  ref={fileRef}
                  type="file"
                  accept="application/json,.json"
                  className="hidden"
                  onChange={(event) => {
                    const file = event.target.files?.[0];
                    if (file) readImport(file);
                    event.target.value = "";
                  }}
                />
                <Button
                  variant="ghost"
                  size="sm"
                  className="!border !border-[color-mix(in_srgb,var(--semantic-error)_28%,transparent)] !text-[var(--semantic-error)] hover:!bg-[color-mix(in_srgb,var(--semantic-error)_8%,transparent)]"
                  icon={<RotateCcw size={12} />}
                  onClick={() => setConfirmReset(true)}
                >
                  Reset local data
                </Button>
              </div>
              <p className="text-[11px] leading-relaxed text-[var(--text-muted)]">
                Workspace import replaces collections, environments and the active
                environment. Secrets are redacted in exports; imported values are
                restored exactly as written.
              </p>
              {importError && (
                <p className="rounded-[4px] border border-[color-mix(in_srgb,var(--semantic-error)_28%,transparent)] bg-[color-mix(in_srgb,var(--semantic-error)_7%,transparent)] px-2.5 py-1.5 text-[11px] text-[var(--semantic-error)]">
                  {importError}
                </p>
              )}
              <div className="h-px bg-[var(--border-subtle)]" />
              <div>
                <div className="mb-1.5 flex items-center justify-between">
                  <span className="eyebrow">Collection exports</span>
                  <button
                    type="button"
                    onClick={() => {
                      if (collections[0]) openExport(collections[0].id);
                    }}
                    className="font-mono text-[9.5px] text-[var(--text-faint)] hover:text-[var(--accent-ink)]"
                  >
                    open exporter
                  </button>
                </div>
                <div className="max-h-[118px] space-y-1 overflow-y-auto pr-1">
                  {collections.map((collection) => (
                    <div
                      key={collection.id}
                      className="flex items-center justify-between gap-2 rounded-[4px] px-2 py-1 hover:bg-[var(--bg-hover)]"
                    >
                      <span className="truncate text-[11.5px] text-[var(--text-secondary)]">
                        {collection.name}
                      </span>
                      <span className="flex shrink-0 items-center gap-1.5">
                        <span className="font-mono text-[9px] text-[var(--text-faint)]">
                          {collection.requests.length}
                        </span>
                        <button
                          type="button"
                          onClick={() => openExport(collection.id)}
                          aria-label={`Export ${collection.name}`}
                          className="text-[var(--text-faint)] hover:text-[var(--accent-ink)]"
                        >
                          <Download size={11} />
                        </button>
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </section>

        <section className="grid gap-4 lg:grid-cols-2">
          <div className="rounded-[7px] border border-[var(--border-subtle)] bg-[var(--bg-surface)]">
            <div className="flex items-center gap-2 border-b border-[var(--border-subtle)] px-4 py-2.5">
              <Command size={14} className="text-[var(--accent-ink)]" />
              <span className="font-display text-[13px] font-semibold tracking-[-0.01em]">
                Keybindings
              </span>
            </div>
            <div className="divide-y divide-[var(--border-subtle)]">
              {SHORTCUTS.map((shortcut) => (
                <div
                  key={shortcut.keys}
                  className="flex items-center justify-between gap-3 px-4 py-2"
                >
                  <span className="text-[11.5px] text-[var(--text-secondary)]">
                    {shortcut.label}
                  </span>
                  <kbd className="kbd">{shortcut.keys}</kbd>
                </div>
              ))}
            </div>
          </div>

          <div className="rounded-[7px] border border-[var(--border-subtle)] bg-[var(--bg-surface)]">
            <div className="flex items-center gap-2 border-b border-[var(--border-subtle)] px-4 py-2.5">
              <ShieldCheck size={14} className="text-[var(--accent-ink)]" />
              <span className="font-display text-[13px] font-semibold tracking-[-0.01em]">
                Instrument
              </span>
            </div>
            <div className="space-y-2 p-4 font-mono text-[10.5px]">
              <div className="flex items-center justify-between gap-3">
                <span className="text-[var(--text-faint)]">relay</span>
                <span className="text-[var(--text-secondary)]">26.04 / local node</span>
              </div>
              <div className="flex items-center justify-between gap-3">
                <span className="text-[var(--text-faint)]">proxy contract</span>
                <span className="text-[var(--text-secondary)]">POST /api/proxy</span>
              </div>
              <div className="flex items-center justify-between gap-3">
                <span className="text-[var(--text-faint)]">webhook ingress</span>
                <span className="text-[var(--text-secondary)]">/api/mock/{activeEndpointId}</span>
              </div>
              <div className="flex items-center justify-between gap-3">
                <span className="text-[var(--text-faint)]">event stream</span>
                <span className="text-[var(--text-secondary)]">SSE /api/stream</span>
              </div>
              <div className="flex items-center justify-between gap-3">
                <span className="text-[var(--text-faint)]">token syntax</span>
                <span className="text-[var(--accent-ink)]">{"{{variable}}"}</span>
              </div>
              <a
                href={`${API_BASE_URL}/api/endpoints/${activeEndpointId}`}
                target="_blank"
                rel="noreferrer"
                className="mt-2 flex items-center justify-between gap-3 rounded-[4px] border border-[var(--border-subtle)] px-2.5 py-1.5 text-[var(--text-secondary)] transition-colors hover:border-[var(--border-accent)] hover:text-[var(--text-primary)]"
              >
                <span>Inspect mock rule API</span>
                <ExternalLink size={11} />
              </a>
            </div>
          </div>
        </section>

        <p className="pb-2 text-center font-mono text-[9px] uppercase tracking-[0.14em] text-[var(--text-faint)]">
          Relay is a local-first instrument · no telemetry leaves this host
        </p>
      </div>

      <PromptDialog
        open={workspacePrompt === "new"}
        onClose={() => setWorkspacePrompt(null)}
        title="New workspace"
        description="Remote workspaces persist collections, environments and active environment separately."
        label="Workspace name"
        placeholder="e.g. Payments platform"
        confirmLabel="Create workspace"
        onSubmit={(name) => {
          void createWorkspace(name);
        }}
      />

      <PromptDialog
        open={workspacePrompt === "rename"}
        onClose={() => setWorkspacePrompt(null)}
        title="Rename workspace"
        label="Workspace name"
        initialValue={activeWorkspaceName}
        confirmLabel="Save name"
        onSubmit={(name) => {
          void renameWorkspace(name);
        }}
      />

      <ConfirmDialog
        open={workspaceToDelete !== null}
        onClose={() => setWorkspaceToDelete(null)}
        title="Delete workspace?"
        description={`“${
          workspaces.find((workspace) => workspace.id === workspaceToDelete)?.name ??
          "This workspace"
        }” and its collections, environments and endpoint links will be removed. This cannot be undone.`}
        confirmLabel="Delete workspace"
        tone="danger"
        onConfirm={() => {
          if (workspaceToDelete) void deleteWorkspace(workspaceToDelete);
          setWorkspaceToDelete(null);
        }}
      />

      <ConfirmDialog
        open={confirmReset}
        onClose={() => setConfirmReset(false)}
        title="Reset the local workspace?"
        description="Collections, environments, tabs, history and settings will be erased from localStorage and reloaded from seeds. This cannot be undone."
        confirmLabel="Erase & reload"
        tone="danger"
        onConfirm={() => {
          Object.values(STORAGE_KEYS).forEach((key) => removeStorage(key));
          window.location.reload();
        }}
      />
    </div>
  );
}
