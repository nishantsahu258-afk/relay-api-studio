"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import type { ReactNode } from "react";
import { createPortal } from "react-dom";
import {
  ArrowRight,
  Braces,
  Command,
  Download,
  Globe2,
  Moon,
  Network,
  RadioTower,
  Save,
  Search,
  Send,
  Settings2,
  SquareTerminal,
  Sun,
  TerminalSquare,
  Zap,
} from "lucide-react";
import { useWorkspace } from "@/lib/workspace-store";
import { METHOD_VAR } from "@/lib/constants";
import { WorkstationMode } from "@/components/shell/NavRail";
import { EmptyState } from "@/components/ui/EmptyState";
import { cx } from "@/lib/cx";

interface PaletteItem {
  id: string;
  label: string;
  hint?: string;
  icon: ReactNode;
  group: string;
  shortcut?: string;
  keywords?: string;
  onSelect: () => void;
}

export function CommandPalette({
  open,
  onClose,
  onNavigate,
}: {
  open: boolean;
  onClose: () => void;
  onNavigate: (mode: WorkstationMode) => void;
}) {
  const {
    collections,
    environments,
    activeEnvId,
    setActiveEnvId,
    openRequest,
    sendActive,
    saveActive,
    createRequest,
    toggleTheme,
    setExplorerOpen,
    settings,
    focusUrl,
    openExport,
    activeTab,
    notify,
  } = useWorkspace();

  const [query, setQuery] = useState("");
  const [activeIndex, setActiveIndex] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLDivElement>(null);
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  useEffect(() => {
    if (!open) return;
    setQuery("");
    setActiveIndex(0);
    const timer = setTimeout(() => inputRef.current?.focus(), 40);
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        onCloseRef.current();
      }
    };
    document.addEventListener("keydown", onKey);
    return () => {
      clearTimeout(timer);
      document.body.style.overflow = previous;
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  const items = useMemo<PaletteItem[]>(() => {
    const list: PaletteItem[] = [];

    collections.forEach((collection) => {
      collection.requests.forEach((request) => {
        list.push({
          id: `request-${request.id}`,
          label: request.name,
          hint: collection.name,
          icon: (
            <span
              className="method-mark w-[38px] text-[9.5px]"
              style={{ color: METHOD_VAR[request.method] }}
            >
              {request.method}
            </span>
          ),
          group: "Requests",
          keywords: `${request.method} ${request.url}`,
          onSelect: () => {
            openRequest(collection.id, request);
            onNavigate("workbench");
          },
        });
      });
    });

    list.push(
      {
        id: "action-send",
        label: "Send active request",
        hint: activeTab?.draft.name,
        icon: <Send size={13} />,
        group: "Actions",
        shortcut: "⌘↵",
        keywords: "run execute fire",
        onSelect: () => {
          void sendActive();
        },
      },
      {
        id: "action-save",
        label: "Save active request",
        icon: <Save size={13} />,
        group: "Actions",
        shortcut: "⌘S",
        keywords: "persist commit",
        onSelect: () => saveActive(),
      },
      {
        id: "action-new",
        label: "Create new request",
        icon: <Zap size={13} />,
        group: "Actions",
        keywords: "add scratch",
        onSelect: () => createRequest(),
      },
      {
        id: "action-focus-url",
        label: "Focus URL editor",
        icon: <TerminalSquare size={13} />,
        group: "Actions",
        shortcut: "⌘E",
        keywords: "address bar location",
        onSelect: () => focusUrl(),
      },
      {
        id: "action-explorer",
        label: settings.explorerOpen ? "Hide collections panel" : "Show collections panel",
        icon: <Network size={13} />,
        group: "Actions",
        shortcut: "⌘B",
        keywords: "sidebar explorer",
        onSelect: () => setExplorerOpen(!settings.explorerOpen),
      },
      {
        id: "action-theme",
        label: settings.theme === "dark" ? "Switch to paper theme" : "Switch to ink theme",
        icon: settings.theme === "dark" ? <Sun size={13} /> : <Moon size={13} />,
        group: "Actions",
        keywords: "light dark appearance",
        onSelect: () => toggleTheme(),
      },
      {
        id: "action-export",
        label: "Export active collection",
        icon: <Download size={13} />,
        group: "Actions",
        keywords: "postman download share",
        onSelect: () => {
          if (activeTab) openExport(activeTab.collectionId);
          else notify("info", "Open a request before exporting");
        },
      }
    );

    environments.forEach((environment) => {
      list.push({
        id: `env-${environment.id}`,
        label: `Use ${environment.name}`,
        hint: environment.id === activeEnvId ? "active" : `${environment.variables.length} vars`,
        icon: (
          <span
            className="h-2 w-2 rounded-full"
            style={{ background: environment.color }}
          />
        ),
        group: "Environments",
        keywords: "switch environment variables",
        onSelect: () => {
          setActiveEnvId(environment.id);
          notify("info", `Environment: ${environment.name}`);
        },
      });
    });

    const modes: { id: WorkstationMode; label: string; icon: ReactNode }[] = [
      { id: "workbench", label: "Open API workbench", icon: <SquareTerminal size={13} /> },
      { id: "webhooks", label: "Open webhook ingress", icon: <RadioTower size={13} /> },
      { id: "environments", label: "Open environment matrix", icon: <Globe2 size={13} /> },
      { id: "history", label: "Open execution ledger", icon: <Command size={13} /> },
      { id: "settings", label: "Open calibration", icon: <Settings2 size={13} /> },
    ];
    modes.forEach((mode) => {
      list.push({
        id: `mode-${mode.id}`,
        label: mode.label,
        icon: mode.icon,
        group: "Navigate",
        keywords: "go panel screen",
        onSelect: () => onNavigate(mode.id),
      });
    });

    return list;
  }, [
    collections,
    environments,
    activeEnvId,
    activeTab,
    settings.explorerOpen,
    settings.theme,
    openRequest,
    onNavigate,
    sendActive,
    saveActive,
    createRequest,
    focusUrl,
    setExplorerOpen,
    toggleTheme,
    openExport,
    setActiveEnvId,
    notify,
  ]);

  const filtered = useMemo(() => {
    const needle = query.trim().toLowerCase();
    if (!needle) return items;
    return items.filter((item) =>
      `${item.label} ${item.hint ?? ""} ${item.keywords ?? ""}`
        .toLowerCase()
        .includes(needle)
    );
  }, [items, query]);

  const grouped = useMemo(() => {
    const map = new Map<string, PaletteItem[]>();
    filtered.forEach((item) => {
      const existing = map.get(item.group) ?? [];
      map.set(item.group, [...existing, item]);
    });
    return Array.from(map.entries());
  }, [filtered]);

  const flat = grouped.flatMap(([, groupItems]) => groupItems);

  useEffect(() => {
    setActiveIndex(0);
  }, [query]);

  useEffect(() => {
    if (activeIndex >= flat.length) {
      setActiveIndex(Math.max(0, flat.length - 1));
    }
  }, [flat.length, activeIndex]);

  useEffect(() => {
    const node = listRef.current?.querySelector<HTMLElement>(
      `[data-index="${activeIndex}"]`
    );
    node?.scrollIntoView({ block: "nearest" });
  }, [activeIndex]);

  if (!open || typeof document === "undefined") return null;

  const commit = (item: PaletteItem) => {
    item.onSelect();
    onClose();
  };

  return createPortal(
    <div
      className="fixed inset-0 z-[80] flex items-start justify-center bg-[rgba(6,11,7,0.62)] px-3 pb-10 pt-[12vh] backdrop-blur-[3px] anim-fade"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
      role="dialog"
      aria-modal="true"
      aria-label="Command palette"
    >
      <div className="w-full max-w-[620px] overflow-hidden rounded-[10px] border border-[var(--border-default)] bg-[var(--bg-surface)] shadow-[var(--shadow-float)] anim-modal">
        <div className="palette-search flex items-center gap-2.5 border-b border-[var(--border-subtle)] px-3.5 py-3">
          <Search size={15} className="shrink-0 text-[var(--text-faint)]" />
          <input
            ref={inputRef}
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === "ArrowDown") {
                event.preventDefault();
                setActiveIndex((prev) =>
                  flat.length === 0 ? 0 : (prev + 1) % flat.length
                );
              } else if (event.key === "ArrowUp") {
                event.preventDefault();
                setActiveIndex((prev) =>
                  flat.length === 0 ? 0 : (prev - 1 + flat.length) % flat.length
                );
              } else if (event.key === "Enter") {
                event.preventDefault();
                if (flat[activeIndex]) commit(flat[activeIndex]);
              }
            }}
            placeholder="Search requests, actions, environments…"
            aria-label="Command palette search"
            className="min-w-0 flex-1 bg-transparent font-mono text-[13px] text-[var(--text-primary)] outline-none placeholder:text-[var(--text-faint)]"
          />
          <kbd className="kbd">esc</kbd>
        </div>

        <div ref={listRef} className="max-h-[52vh] overflow-y-auto p-1.5">
          {flat.length === 0 ? (
            <EmptyState
              compact
              icon={<Braces size={16} />}
              title="No matches"
              description={`Nothing in the workspace answers to “${query}”.`}
            />
          ) : (
            grouped.map(([group, groupItems]) => (
              <div key={group} className="mb-1">
                <div className="eyebrow px-2.5 pb-1 pt-2">{group}</div>
                {groupItems.map((item) => {
                  const index = flat.indexOf(item);
                  const active = index === activeIndex;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      data-index={index}
                      onMouseEnter={() => setActiveIndex(index)}
                      onClick={() => commit(item)}
                      className={cx(
                        "flex w-full items-center gap-2.5 rounded-[5px] px-2.5 py-[7px] text-left transition-colors",
                        active ? "bg-[var(--bg-active)]" : "hover:bg-[var(--bg-hover)]"
                      )}
                    >
                      <span className="flex h-5 w-5 shrink-0 items-center justify-center text-[var(--text-muted)]">
                        {item.icon}
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-[12.5px] text-[var(--text-primary)]">
                          {item.label}
                        </span>
                        {item.hint && (
                          <span className="block truncate font-mono text-[9.5px] text-[var(--text-faint)]">
                            {item.hint}
                          </span>
                        )}
                      </span>
                      {item.shortcut && (
                        <kbd className="kbd !h-[17px] !min-w-[17px] !text-[10px]">
                          {item.shortcut}
                        </kbd>
                      )}
                      <ArrowRight
                        size={11}
                        className={cx(
                          "shrink-0 transition-opacity",
                          active ? "text-[var(--accent-ink)] opacity-100" : "opacity-0"
                        )}
                      />
                    </button>
                  );
                })}
              </div>
            ))
          )}
        </div>

        <div className="flex items-center justify-between border-t border-[var(--border-subtle)] bg-[var(--bg-secondary)] px-3.5 py-2 font-mono text-[9.5px] uppercase tracking-[0.08em] text-[var(--text-faint)]">
          <span className="flex items-center gap-3">
            <span className="flex items-center gap-1">
              <kbd className="kbd !h-[16px] !min-w-[16px] !text-[9px]">↑↓</kbd>
              move
            </span>
            <span className="flex items-center gap-1">
              <kbd className="kbd !h-[16px] !min-w-[16px] !text-[9px]">↵</kbd>
              run
            </span>
          </span>
          <span>{flat.length} results</span>
        </div>
      </div>
    </div>,
    document.body
  );
}
