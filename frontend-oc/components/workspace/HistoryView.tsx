"use client";

import { useEffect, useMemo, useState } from "react";
import {
  ArrowLeft,
  CalendarDays,
  Copy,
  Filter,
  RotateCcw,
  ScrollText,
  Search,
  Trash2,
  X,
} from "lucide-react";
import { HistoryEntry, Method } from "@/types/relay";
import { METHODS } from "@/lib/constants";
import { useWorkspace } from "@/lib/workspace-store";
import {
  byteLength,
  formatBytes,
  formatDateTime,
  formatClock,
} from "@/lib/interpolation";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { IconButton } from "@/components/ui/IconButton";
import { EmptyState } from "@/components/ui/EmptyState";
import { CodeViewer } from "@/components/ui/CodeViewer";
import { ConfirmDialog } from "@/components/ui/Dialogs";
import { cx } from "@/lib/cx";

type Filter = "all" | Method;

export function HistoryView() {
  const { history, clearHistory, replayHistory, notify } = useWorkspace();
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<Filter>("all");
  const [selectedId, setSelectedId] = useState<string | null>(
    history[0]?.id ?? null
  );
  const [confirmClear, setConfirmClear] = useState(false);

  useEffect(() => {
    if (history.length === 0) {
      setSelectedId(null);
    } else if (!history.some((entry) => entry.id === selectedId)) {
      setSelectedId(history[0].id);
    }
  }, [history, selectedId]);

  const filtered = useMemo(() => {
    const needle = query.trim().toLowerCase();
    return history.filter((entry) => {
      if (filter !== "all" && entry.method !== filter) return false;
      if (!needle) return true;
      return (
        entry.name.toLowerCase().includes(needle) ||
        entry.rawUrl.toLowerCase().includes(needle) ||
        entry.resolvedUrl.toLowerCase().includes(needle) ||
        entry.environmentName.toLowerCase().includes(needle)
      );
    });
  }, [history, filter, query]);

  const selected =
    history.find((entry) => entry.id === selectedId) ?? filtered[0] ?? null;

  const successRate = useMemo(() => {
    if (history.length === 0) return 0;
    return Math.round(
      (history.filter((entry) => entry.status >= 200 && entry.status < 400).length /
        history.length) *
        100
    );
  }, [history]);

  const methodFilters: { value: Filter; label: string }[] = [
    { value: "all", label: "All" },
    ...METHODS.slice(0, 5).map((method) => ({ value: method as Filter, label: method })),
  ];

  return (
    <div className="flex h-full min-h-0 flex-col overflow-hidden xl:flex-row">
      <div className="flex min-h-0 min-w-0 flex-1 flex-col border-b border-[var(--border-subtle)] xl:border-b-0 xl:border-r">
        <div className="shrink-0 border-b border-[var(--border-subtle)] bg-[var(--bg-secondary)] px-3.5 py-3">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <div className="flex items-center gap-2">
                <ScrollText size={14} className="text-[var(--accent-ink)]" />
                <h1 className="font-display text-[16px] font-semibold tracking-[-0.02em]">
                  Execution ledger
                </h1>
                <span className="rounded-[3px] border border-[var(--border-subtle)] bg-[var(--bg-app)] px-1.5 py-[1px] font-mono text-[9.5px] text-[var(--text-faint)]">
                  {history.length}
                </span>
              </div>
              <p className="mt-1 font-mono text-[10px] text-[var(--text-faint)]">
                {successRate}% success · {history.filter((entry) => entry.status === 0).length}{" "}
                transport errors
              </p>
            </div>
            <button
              type="button"
              disabled={history.length === 0}
              onClick={() => setConfirmClear(true)}
              className="flex items-center gap-1.5 rounded-[4px] border border-[var(--border-default)] px-2 py-1.5 text-[11px] text-[var(--text-secondary)] transition-colors hover:border-[color-mix(in_srgb,var(--semantic-error)_35%,transparent)] hover:text-[var(--semantic-error)] disabled:opacity-40"
            >
              <Trash2 size={11} />
              Clear ledger
            </button>
          </div>

          <div className="mt-3 flex flex-wrap items-center gap-2">
            <div className="flex min-w-[180px] flex-1 items-center gap-2 rounded-[4px] border border-[var(--border-subtle)] bg-[var(--bg-app)] px-2 py-1.5 focus-within:border-[var(--border-accent)]">
              <Search size={11} className="text-[var(--text-faint)]" />
              <input
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder="Search name, URL or environment"
                aria-label="Search history"
                className="w-full bg-transparent font-mono text-[11px] text-[var(--text-primary)] outline-none placeholder:text-[var(--text-faint)]"
              />
              {query && (
                <button
                  type="button"
                  onClick={() => setQuery("")}
                  aria-label="Clear search"
                  className="text-[var(--text-faint)] hover:text-[var(--text-primary)]"
                >
                  <X size={10} />
                </button>
              )}
            </div>
            <div className="no-scrollbar flex items-center gap-1 overflow-x-auto">
              {methodFilters.map((item) => (
                <button
                  key={item.value}
                  type="button"
                  onClick={() => setFilter(item.value)}
                  className={cx(
                    "shrink-0 rounded-[3px] border px-2 py-[3px] font-mono text-[9.5px] uppercase tracking-[0.06em] transition-colors",
                    filter === item.value
                      ? "border-[var(--border-accent)] bg-[var(--bg-active)] text-[var(--accent-ink)]"
                      : "border-[var(--border-subtle)] text-[var(--text-faint)] hover:text-[var(--text-secondary)]"
                  )}
                >
                  {item.label}
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="min-h-0 flex-1 overflow-y-auto">
          {history.length === 0 ? (
            <EmptyState
              icon={<ScrollText size={19} />}
              title="No executions recorded"
              description="Every send writes a ledger entry with the request snapshot, resolved URL, status and timing. Nothing is uploaded."
            />
          ) : filtered.length === 0 ? (
            <p className="py-12 text-center text-[12px] text-[var(--text-muted)]">
              No entries match the current filter.
            </p>
          ) : (
            <div>
              <div className="sticky top-0 z-[1] hidden grid-cols-[86px_minmax(0,1.4fr)_minmax(0,1.1fr)_72px_62px_74px] items-center gap-2 border-b border-[var(--border-subtle)] bg-[var(--bg-app)] px-3.5 py-1.5 md:grid">
                <span className="eyebrow">method</span>
                <span className="eyebrow">request</span>
                <span className="eyebrow">target</span>
                <span className="eyebrow text-right">status</span>
                <span className="eyebrow text-right">time</span>
                <span className="eyebrow text-right">when</span>
              </div>
              {filtered.map((entry) => (
                <HistoryRow
                  key={entry.id}
                  entry={entry}
                  active={selected?.id === entry.id}
                  onClick={() => setSelectedId(entry.id)}
                />
              ))}
            </div>
          )}
        </div>
      </div>

      <aside className="flex min-h-0 w-full shrink-0 flex-col bg-[var(--bg-app)] xl:w-[400px]">
        {!selected ? (
          <EmptyState
            compact
            icon={<Filter size={17} />}
            title="Select an entry"
            description="The stored request snapshot and its resolution appear here."
            className="flex-1"
          />
        ) : (
          <>
            <div className="shrink-0 border-b border-[var(--border-subtle)] bg-[var(--bg-secondary)] px-3.5 py-3">
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <StatusBadge status={selected.status} size="xs" />
                    <span className="method-mark" style={{ color: "var(--method-other)" }}>
                      {selected.method}
                    </span>
                  </div>
                  <h2 className="mt-1.5 truncate font-display text-[15px] font-semibold tracking-[-0.015em]">
                    {selected.name}
                  </h2>
                  <p className="mt-0.5 font-mono text-[9.5px] text-[var(--text-faint)]">
                    {formatDateTime(selected.timestamp)} · {selected.time} ms ·{" "}
                    {formatBytes(selected.size || byteLength(selected.resolvedUrl))}
                  </p>
                </div>
                <div className="flex shrink-0 items-center gap-0.5">
                  <IconButton
                    label="Copy resolved URL"
                    size={26}
                    onClick={() => {
                      navigator.clipboard?.writeText(selected.resolvedUrl);
                      notify("info", "Resolved URL copied");
                    }}
                  >
                    <Copy size={12} />
                  </IconButton>
                  <IconButton
                    label="Replay request"
                    size={26}
                    onClick={() => replayHistory(selected)}
                  >
                    <RotateCcw size={12} />
                  </IconButton>
                </div>
              </div>
            </div>

            <div className="min-h-0 flex-1 space-y-3 overflow-y-auto p-3.5">
              <div className="rounded-[5px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-2.5">
                <div className="eyebrow mb-1.5">Resolved target</div>
                <p className="break-all font-mono text-[10.5px] leading-relaxed text-[var(--text-secondary)]">
                  {selected.resolvedUrl || "—"}
                </p>
                {selected.rawUrl !== selected.resolvedUrl && (
                  <>
                    <div className="eyebrow mb-1.5 mt-2.5">Template</div>
                    <p className="break-all font-mono text-[10.5px] leading-relaxed text-[var(--text-muted)]">
                      {selected.rawUrl}
                    </p>
                  </>
                )}
                <div className="mt-2 flex items-center gap-2 font-mono text-[9.5px] text-[var(--text-faint)]">
                  <CalendarDays size={10} />
                  environment: {selected.environmentName}
                </div>
              </div>

              <div>
                <div className="mb-1.5 flex items-center justify-between">
                  <span className="eyebrow">Headers</span>
                  <span className="font-mono text-[9.5px] text-[var(--text-faint)]">
                    {selected.request.headers.filter((header) => header.enabled !== false && header.key).length}
                  </span>
                </div>
                {selected.request.headers.filter((header) => header.enabled !== false && header.key)
                  .length === 0 ? (
                  <p className="rounded-[5px] border border-dashed border-[var(--border-default)] px-2.5 py-3 text-[11px] text-[var(--text-faint)]">
                    No headers were attached.
                  </p>
                ) : (
                  <div className="overflow-hidden rounded-[5px] border border-[var(--border-subtle)]">
                    {selected.request.headers
                      .filter((header) => header.enabled !== false && header.key)
                      .map((header) => (
                        <div
                          key={header.key}
                          className="grid grid-cols-[minmax(90px,0.7fr)_minmax(0,1.3fr)] border-b border-[var(--border-subtle)] last:border-b-0"
                        >
                          <span className="border-r border-[var(--border-subtle)] bg-[var(--bg-secondary)] px-2 py-1 font-mono text-[10px] text-[var(--semantic-info)]">
                            {header.key}
                          </span>
                          <span className="break-all px-2 py-1 font-mono text-[10px] text-[var(--text-secondary)]">
                            {header.value}
                          </span>
                        </div>
                      ))}
                  </div>
                )}
              </div>

              {selected.request.body.trim() && (
                <div>
                  <div className="mb-1.5 flex items-center justify-between">
                    <span className="eyebrow">Body snapshot</span>
                    <span className="font-mono text-[9px] uppercase text-[var(--text-faint)]">
                      {selected.request.bodyType ?? "raw"}
                    </span>
                  </div>
                  <div className="max-h-[240px] overflow-auto rounded-[5px] border border-[var(--border-subtle)]">
                    <CodeViewer
                      code={selected.request.body}
                      language={selected.request.bodyType === "json" ? "json" : "raw"}
                      showLineNumbers={false}
                    />
                  </div>
                </div>
              )}

              <div className="rounded-[5px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-2.5">
                <div className="eyebrow mb-1.5">Auth</div>
                <div className="font-mono text-[10.5px] text-[var(--text-secondary)]">
                  {selected.request.auth?.type && selected.request.auth.type !== "none"
                    ? selected.request.auth.type
                    : "none attached"}
                </div>
              </div>

              <button
                type="button"
                onClick={() => replayHistory(selected)}
                className="flex w-full items-center justify-center gap-2 rounded-[5px] border border-[var(--border-accent)] px-3 py-2 text-[12px] font-medium text-[var(--accent-ink)] transition-colors hover:bg-[var(--bg-active)]"
              >
                <ArrowLeft size={12} className="rotate-180" />
                Restore & open request
              </button>
            </div>
          </>
        )}
      </aside>

      <ConfirmDialog
        open={confirmClear}
        onClose={() => setConfirmClear(false)}
        title="Clear execution ledger?"
        description={`All ${history.length} recorded executions will be erased from this workspace. Stored requests and environments are not affected.`}
        confirmLabel="Clear ledger"
        tone="danger"
        onConfirm={clearHistory}
      />
    </div>
  );
}

function HistoryRow({
  entry,
  active,
  onClick,
}: {
  entry: HistoryEntry;
  active: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={cx(
        "grid w-full grid-cols-[1fr_auto] items-center gap-2 border-b border-[var(--border-subtle)] px-3.5 py-2 text-left transition-colors md:grid-cols-[86px_minmax(0,1.4fr)_minmax(0,1.1fr)_72px_62px_74px] md:gap-2",
        active ? "bg-[var(--bg-active)]" : "hover:bg-[var(--bg-hover)]"
      )}
    >
      <div className="flex min-w-0 items-center gap-2 md:contents">
        <span
          className={cx(
            "method-mark shrink-0 md:w-[80px]"
          )}
          style={{
            color:
              entry.method === "GET"
                ? "var(--method-get)"
                : entry.method === "POST"
                ? "var(--method-post)"
                : entry.method === "PUT"
                ? "var(--method-put)"
                : entry.method === "PATCH"
                ? "var(--method-patch)"
                : entry.method === "DELETE"
                ? "var(--method-delete)"
                : "var(--method-other)",
          }}
        >
          {entry.method}
        </span>
        <span
          className={cx(
            "truncate text-[12px] md:text-[11.5px]",
            active ? "text-[var(--text-primary)]" : "text-[var(--text-secondary)]"
          )}
        >
          {entry.name}
        </span>
      </div>
      <span className="hidden min-w-0 truncate font-mono text-[10px] text-[var(--text-faint)] md:block">
        {entry.resolvedUrl || entry.rawUrl}
      </span>
      <span className="hidden justify-end md:flex">
        <StatusBadge status={entry.status} size="xs" showText={false} />
      </span>
      <span className="hidden justify-end font-mono text-[10px] text-[var(--text-muted)] md:flex">
        {entry.time} ms
      </span>
      <span className="hidden justify-end font-mono text-[9.5px] text-[var(--text-faint)] md:flex">
        {formatClock(entry.timestamp)}
      </span>
      <span className="flex items-center justify-end gap-2 md:hidden">
        <StatusBadge status={entry.status} size="xs" showText={false} />
        <span className="font-mono text-[9.5px] text-[var(--text-faint)]">
          {formatClock(entry.timestamp)}
        </span>
      </span>
    </button>
  );
}
