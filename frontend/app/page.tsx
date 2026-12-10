"use client";

import { useCallback, useEffect, useRef, useState, type CSSProperties } from "react";
import {
  ArrowDownToLine,
  Boxes,
  LogOut,
  Moon,
  Pencil,
  Plus,
  Settings2,
  Sun,
  TerminalSquare,
} from "lucide-react";
import { WorkspaceProvider, useWorkspace } from "@/lib/workspace-store";
import { AuthScreen } from "@/components/auth/AuthScreen";
import { NavRail, MobileNav, WorkstationMode } from "@/components/shell/NavRail";
import { TopBar } from "@/components/shell/TopBar";
import { ExplorerPanel } from "@/components/workspace/ExplorerPanel";
import { RequestTabs } from "@/components/workspace/RequestTabs";
import { RequestWorkspace } from "@/components/workspace/RequestWorkspace";
import { ResponsePanel } from "@/components/workspace/ResponsePanel";
import { EnvironmentStudio } from "@/components/workspace/EnvironmentStudio";
import { WebhookStudio } from "@/components/workspace/WebhookStudio";
import { HistoryView } from "@/components/workspace/HistoryView";
import { SettingsView } from "@/components/workspace/SettingsView";
import { ExportDialog } from "@/components/workspace/ExportDialog";
import { CommandPalette } from "@/components/ui/CommandPalette";
import { ContextMenu, MenuItem } from "@/components/ui/ContextMenu";
import { PromptDialog } from "@/components/ui/Dialogs";
import { Toasts } from "@/components/ui/Toasts";
import { EmptyState } from "@/components/ui/EmptyState";
import { Spinner } from "@/components/ui/Spinner";
import { buildWorkspaceExport, downloadTextFile } from "@/lib/export";

const SIDE_BY_SIDE_QUERY = "(min-width: 1280px)";

export default function RelayWorkstation() {
  return (
    <WorkspaceProvider>
      <Workstation />
    </WorkspaceProvider>
  );
}

function Workstation() {
  const {
    hydrated,
    session,
    settings,
    setExplorerOpen,
    setSplit,
    collections,
    environments,
    activeEnvId,
    activeTab,
    tabs,
    createRequest,
    sendActive,
    saveActive,
    focusUrl,
    toggleTheme,
    logout,
    notify,
    activeWorkspaceName,
    createWorkspace,
    renameWorkspace,
  } = useWorkspace();

  const [mode, setMode] = useState<WorkstationMode>("workbench");
  const [commandOpen, setCommandOpen] = useState(false);
  const [mobileExplorer, setMobileExplorer] = useState(false);
  const [accountMenu, setAccountMenu] = useState<{ x: number; y: number } | null>(
    null
  );
  const [workspacePrompt, setWorkspacePrompt] = useState<
    "new" | "rename" | null
  >(null);
  const [dragging, setDragging] = useState(false);
  const [sideBySide, setSideBySide] = useState(false);
  const splitRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const query = window.matchMedia(SIDE_BY_SIDE_QUERY);
    const update = () => setSideBySide(query.matches);
    update();
    query.addEventListener("change", update);
    return () => query.removeEventListener("change", update);
  }, []);

  const toggleExplorer = useCallback(() => {
    if (typeof window !== "undefined" && window.innerWidth < 768) {
      setMobileExplorer((prev) => !prev);
    } else {
      setExplorerOpen(!settings.explorerOpen);
    }
  }, [setExplorerOpen, settings.explorerOpen]);

  useEffect(() => {
    if (!session) return;
    const onKeyDown = (event: KeyboardEvent) => {
      const modifier = event.metaKey || event.ctrlKey;
      if (modifier && event.key.toLowerCase() === "k") {
        event.preventDefault();
        setCommandOpen((prev) => !prev);
        return;
      }
      if (commandOpen) return;
      if (modifier && event.key.toLowerCase() === "s") {
        event.preventDefault();
        if (mode === "workbench") saveActive();
        return;
      }
      if (modifier && event.key === "Enter") {
        if (mode === "workbench") {
          event.preventDefault();
          void sendActive();
        }
        return;
      }
      if (modifier && event.key.toLowerCase() === "b") {
        event.preventDefault();
        toggleExplorer();
        return;
      }
      if (modifier && event.key.toLowerCase() === "e") {
        event.preventDefault();
        setMode("workbench");
        focusUrl();
        return;
      }
      if (event.key === "Escape") {
        setMobileExplorer(false);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [
    session,
    mode,
    commandOpen,
    saveActive,
    sendActive,
    toggleExplorer,
    focusUrl,
  ]);

  const navigate = (next: WorkstationMode) => {
    setMode(next);
    setMobileExplorer(false);
  };

  useEffect(() => {
    if (!dragging) return;
    const horizontal = window.matchMedia(SIDE_BY_SIDE_QUERY).matches;
    const onMove = (event: PointerEvent) => {
      const rect = splitRef.current?.getBoundingClientRect();
      if (!rect) return;
      if (horizontal) {
        if (rect.width === 0) return;
        setSplit(((event.clientX - rect.left) / rect.width) * 100);
      } else {
        if (rect.height === 0) return;
        setSplit(((event.clientY - rect.top) / rect.height) * 100);
      }
    };
    const onUp = () => setDragging(false);
    const previousSelect = document.body.style.userSelect;
    const previousCursor = document.body.style.cursor;
    document.body.style.userSelect = "none";
    document.body.style.cursor = horizontal ? "col-resize" : "row-resize";
    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onUp);
    return () => {
      document.body.style.userSelect = previousSelect;
      document.body.style.cursor = previousCursor;
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
    };
  }, [dragging, setSplit]);

  const accountItems: MenuItem[] = [
    {
      id: "settings",
      label: "Calibration & settings",
      icon: <Settings2 size={13} />,
      onSelect: () => navigate("settings"),
    },
    {
      id: "export-workspace",
      label: "Export workspace",
      icon: <ArrowDownToLine size={13} />,
      onSelect: () => {
        const payload = buildWorkspaceExport(
          collections,
          environments,
          activeEnvId,
          true
        );
        downloadTextFile(payload.filename, payload.content);
        notify("success", "Workspace exported");
      },
    },
    {
      id: "new-workspace",
      label: "New workspace",
      icon: <Boxes size={13} />,
      onSelect: () => setWorkspacePrompt("new"),
    },
    {
      id: "rename-workspace",
      label: "Rename workspace",
      icon: <Pencil size={13} />,
      onSelect: () => setWorkspacePrompt("rename"),
    },
    {
      id: "theme",
      label: settings.theme === "dark" ? "Switch to paper" : "Switch to ink",
      icon: settings.theme === "dark" ? <Sun size={13} /> : <Moon size={13} />,
      onSelect: toggleTheme,
    },
    { id: "sep", label: "", separator: true },
    {
      id: "logout",
      label: "Sign out of Relay",
      icon: <LogOut size={13} />,
      danger: true,
      onSelect: logout,
    },
  ];

  if (!hydrated) {
    return (
      <div className="flex h-[100dvh] flex-col items-center justify-center bg-[var(--bg-app)]">
        <div className="relative mb-4 flex h-10 w-10 items-center justify-center rounded-[7px] bg-[var(--accent)] text-[var(--accent-foreground)]">
          <span className="font-display text-[19px] font-bold leading-none">R</span>
        </div>
        <div className="flex items-center gap-2 font-mono text-[10px] uppercase tracking-[0.18em] text-[var(--text-muted)]">
          <Spinner size={11} />
          Mounting workstation
        </div>
      </div>
    );
  }

  if (!session) {
    return <AuthScreen />;
  }

  const split = settings.split;

  return (
    <div className="flex h-[100dvh] flex-col overflow-hidden bg-[var(--bg-app)] text-[var(--text-primary)]">
      <div
        className={`workbench-grid ${
          mode !== "workbench" || !settings.explorerOpen ? "explorer-closed" : ""
        }`}
      >
        {/* Top bar — SCOPE 62px */}
        <div className="workbench-top">
          <TopBar
            mode={mode}
            explorerOpen={
              typeof window !== "undefined" && window.innerWidth < 768
                ? mobileExplorer
                : settings.explorerOpen
            }
            onToggleExplorer={toggleExplorer}
            onOpenCommand={() => setCommandOpen(true)}
            onOpenAccount={(x, y) => setAccountMenu({ x, y })}
          />
        </div>

        {/* Left rail — SCOPE 58px */}
        <div className="workbench-rail">
          <NavRail
            mode={mode}
            onModeChange={navigate}
            onOpenCommand={() => setCommandOpen(true)}
            onOpenAccount={(x, y) => setAccountMenu({ x, y })}
          />
        </div>

        {/* Collections sidebar — SCOPE 236px (workbench only) */}
        {mode === "workbench" && (
          <div className="workbench-collections">
            {settings.explorerOpen && (
              <ExplorerPanel onNavigate={() => undefined} />
            )}
          </div>
        )}

        {/* Main content area */}
        <main className="workbench-content">
          {mode === "workbench" ? (
            <>
              <h1 className="sr-only">API Workbench</h1>
              <RequestTabs />
              {tabs.length === 0 || !activeTab ? (
                <div className="flex min-h-0 flex-1 flex-col items-center justify-center">
                  <EmptyState
                    icon={<TerminalSquare size={20} />}
                    title="The bench is empty"
                    description="Open a request from a collection, or compose a fresh one. Tabs preserve drafts while you move between observations."
                    action={
                      <button
                        type="button"
                        onClick={() => createRequest()}
                        className="flex items-center gap-2 rounded-[5px] bg-[var(--accent)] px-3.5 py-2 text-[12px] font-semibold text-[var(--accent-foreground)]"
                      >
                        <Plus size={13} /> Compose request
                      </button>
                    }
                  />
                </div>
              ) : (
                <div
                  ref={splitRef}
                  className="request-split flex min-h-0 flex-1"
                  style={{ "--split": `${split}%` } as CSSProperties}
                >
                  <div className="request-pane flex flex-col overflow-hidden">
                    <RequestWorkspace />
                  </div>
                  <div
                    role="separator"
                    aria-orientation={sideBySide ? "vertical" : "horizontal"}
                    aria-label="Resize request and response panels"
                    className="resize-handle split-handle"
                    data-dragging={dragging ? "true" : "false"}
                    onPointerDown={(event) => {
                      event.preventDefault();
                      setDragging(true);
                    }}
                    onDoubleClick={() => setSplit(54)}
                  >
                    <span className="split-grip absolute left-1/2 top-1/2 z-10 -translate-x-1/2 -translate-y-1/2 rounded-full bg-[var(--border-default)]" />
                  </div>
                  <div className="response-pane flex flex-col overflow-hidden">
                    <ResponsePanel />
                  </div>
                </div>
              )}
            </>
          ) : (
            <div className="flex min-h-0 flex-1 overflow-hidden">
              {mode === "webhooks" ? (
                <>
                  <h1 className="sr-only">Webhook Ingress</h1>
                  <WebhookStudio />
                </>
              ) : mode === "environments" ? (
                <EnvironmentStudio />
              ) : mode === "history" ? (
                <HistoryView />
              ) : mode === "settings" ? (
                <SettingsView />
              ) : null}
            </div>
          )}
        </main>
      </div>

      {mobileExplorer && mode === "workbench" && (
        <div className="fixed inset-0 z-[60] flex md:hidden">
          <div
            className="absolute inset-0 bg-[rgba(6,11,7,0.6)] backdrop-blur-[2px] anim-fade"
            onClick={() => setMobileExplorer(false)}
          />
          <div className="relative z-10 h-full anim-fade">
            <ExplorerPanel onNavigate={() => setMobileExplorer(false)} />
          </div>
        </div>
      )}

      <MobileNav
        mode={mode}
        onModeChange={navigate}
        onOpenCommand={() => setCommandOpen(true)}
      />

      <CommandPalette
        open={commandOpen}
        onClose={() => setCommandOpen(false)}
        onNavigate={navigate}
      />

      <ExportDialog />

      <ContextMenu
        open={accountMenu !== null}
        x={accountMenu?.x ?? 0}
        y={accountMenu?.y ?? 0}
        items={accountItems}
        onClose={() => setAccountMenu(null)}
        header={`${session.user.name} · ${session.mode}`}
        width={236}
      />

      <PromptDialog
        open={workspacePrompt === "new"}
        onClose={() => setWorkspacePrompt(null)}
        title="New workspace"
        description="Workspaces keep separate collections, environments, and mock endpoints."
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

      <Toasts />
    </div>
  );
}
