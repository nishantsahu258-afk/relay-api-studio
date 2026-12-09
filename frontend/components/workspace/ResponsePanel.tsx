"use client";

import { useMemo, useState } from "react";
import {
  AlertOctagon,
  ArrowDownToLine,
  Braces,
  Check,
  ChevronDown,
  ChevronRight,
  Clipboard,
  Clock3,
  Download,
  FileJson2,
  Inbox,
  Search,
  WrapText,
} from "lucide-react";
import { useWorkspace } from "@/lib/workspace-store";
import {
  byteLength,
  formatBytes,
  formatClock,
  isValidJson,
  prettyJson,
} from "@/lib/interpolation";
import { statusText } from "@/lib/interpolation";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { Segmented } from "@/components/ui/Segmented";
import { CodeViewer } from "@/components/ui/CodeViewer";
import { JsonTree } from "@/components/ui/JsonTree";
import { IconButton } from "@/components/ui/IconButton";
import { EmptyState } from "@/components/ui/EmptyState";
import { Spinner } from "@/components/ui/Spinner";
import { cx } from "@/lib/cx";
import { downloadTextFile } from "@/lib/export";

type ResponseView = "pretty" | "raw" | "headers" | "structure";

export function ResponsePanel() {
  const {
    activeResponse,
    activeLoading,
    activeRequest,
    settings,
    setResponseView,
    notify,
  } = useWorkspace();

  const [view, setView] = useState<ResponseView>(
    settings.responseView === "raw" ? "raw" : "pretty"
  );
  const [search, setSearch] = useState("");
  const [wrap, setWrap] = useState(false);
  const [copied, setCopied] = useState(false);
  const [headerFilter, setHeaderFilter] = useState("");
  const [collapsedGroups, setCollapsedGroups] = useState<Record<string, boolean>>(
    {}
  );

  const data = activeResponse?.data ?? "";
  const status = activeResponse?.status ?? 0;
  const jsonValid = useMemo(() => isValidJson(data) && data.trim().length > 0, [data]);
  const parsed = useMemo<unknown>(() => {
    if (!jsonValid) return null;
    try {
      return JSON.parse(data);
    } catch {
      return null;
    }
  }, [data, jsonValid]);

  const pretty = useMemo(
    () => (jsonValid ? prettyJson(data) : data),
    [data, jsonValid]
  );

  const displayed = view === "raw" ? data : pretty;

  const headerEntries = useMemo(
    () => Object.entries(activeResponse?.headers ?? {}),
    [activeResponse?.headers]
  );
  const filteredHeaders = useMemo(() => {
    const needle = headerFilter.trim().toLowerCase();
    if (!needle) return headerEntries;
    return headerEntries.filter(
      ([key, value]) =>
        key.toLowerCase().includes(needle) || value.toLowerCase().includes(needle)
    );
  }, [headerEntries, headerFilter]);

  const groupedHeaders = useMemo(() => {
    const groups: Record<string, [string, string][]> = {
      content: [],
      caching: [],
      transport: [],
      security: [],
      other: [],
    };
    filteredHeaders.forEach(([key, value]) => {
      const lower = key.toLowerCase();
      if (lower.startsWith("content-")) groups.content.push([key, value]);
      else if (lower.startsWith("cache") || lower === "etag" || lower === "expires" || lower === "age")
        groups.caching.push([key, value]);
      else if (lower === "server" || lower === "date" || lower === "connection" || lower === "transfer-encoding")
        groups.transport.push([key, value]);
      else if (
        lower.startsWith("x-") ||
        lower.includes("security") ||
        lower === "strict-transport-security"
      )
        groups.security.push([key, value]);
      else groups.other.push([key, value]);
    });
    return Object.entries(groups).filter(([, items]) => items.length > 0);
  }, [filteredHeaders]);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(data);
      setCopied(true);
      setTimeout(() => setCopied(false), 1600);
      notify("success", "Response body copied");
    } catch {
      notify("error", "Clipboard access was blocked");
    }
  };

  const download = () => {
    if (!activeResponse) return;
    const extension = jsonValid ? "json" : "txt";
    downloadTextFile(
      `${activeRequest?.name.toLowerCase().replace(/[^a-z0-9]+/g, "-") ?? "response"}-${status}.${extension}`,
      data,
      jsonValid ? "application/json" : "text/plain"
    );
    notify("success", "Response downloaded");
  };

  const onViewChange = (next: ResponseView) => {
    setView(next);
    if (next === "pretty" || next === "raw") setResponseView(next);
  };

  return (
    <div className="flex h-full min-h-0 flex-col bg-[var(--bg-surface)]">
      <div className="flex min-h-[58px] shrink-0 items-center justify-between gap-2 border-b border-[var(--border-default)] px-[15px]">
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <h2 className="font-display text-[13px] font-bold leading-none tracking-[-0.025em] text-[var(--text-primary)]">
              Response
            </h2>
            {!activeResponse && !activeLoading && (
              <span className="font-mono text-[9px] uppercase tracking-[0.12em] text-[var(--text-faint)]">
                idle
              </span>
            )}
            {activeLoading && (
              <span className="flex items-center gap-1.5 font-mono text-[9px] uppercase tracking-[0.12em] text-[var(--semantic-warning)]">
                <Spinner size={10} /> awaiting
              </span>
            )}
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-1">
          {activeResponse && (
            <>
              <IconButton
                label={copied ? "Copied" : "Copy response"}
                size={26}
                onClick={copy}
              >
                {copied ? (
                  <Check size={13} style={{ color: "var(--semantic-success)" }} />
                ) : (
                  <Clipboard size={13} />
                )}
              </IconButton>
              <IconButton label="Download response" size={26} onClick={download}>
                <Download size={13} />
              </IconButton>
            </>
          )}
        </div>
      </div>

      {activeResponse && (
        <div className="no-scrollbar flex min-h-[44px] shrink-0 items-center gap-[13px] overflow-x-auto whitespace-nowrap border-b border-[var(--border-default)] px-[15px] font-mono text-[9.5px] text-[var(--text-muted)]">
          <StatusBadge status={status} size="sm" />
          <span className="flex items-center gap-1">
            <Clock3 size={10} className="text-[var(--text-faint)]" />
            {activeResponse.time} ms
          </span>
          <span className="flex items-center gap-1">
            <ArrowDownToLine size={10} className="text-[var(--text-faint)]" />
            {formatBytes(activeResponse.size ?? byteLength(data))}
          </span>
          {activeResponse.at && (
            <span className="text-[var(--text-faint)]">
              at {formatClock(activeResponse.at)}
            </span>
          )}
          {activeResponse.networkError && (
            <span className="flex items-center gap-1 rounded-[3px] border border-[color-mix(in_srgb,var(--semantic-error)_28%,transparent)] bg-[color-mix(in_srgb,var(--semantic-error)_8%,transparent)] px-1.5 py-[1px] font-mono text-[9.5px] uppercase tracking-[0.06em] text-[var(--semantic-error)]">
              <AlertOctagon size={9} /> transport
            </span>
          )}
        </div>
      )}

      {activeResponse && (
        <>
          <div
            className="no-scrollbar flex min-h-[39px] shrink-0 items-stretch gap-[19px] overflow-x-auto border-b border-[var(--border-default)] px-[15px]"
            role="tablist"
            aria-label="Response sections"
          >
            <button
              type="button"
              role="tab"
              data-value="pretty"
              aria-selected={view === "pretty" || view === "raw"}
              onClick={() => {
                if (view === "headers" || view === "structure") {
                  onViewChange(settings.responseView === "raw" ? "raw" : "pretty");
                }
              }}
              className={cx(
                "relative flex shrink-0 items-center gap-[5px] py-2 text-[10.5px] font-medium transition-colors",
                view === "pretty" || view === "raw"
                  ? "text-[var(--text-primary)]"
                  : "text-[var(--text-muted)] hover:text-[var(--text-primary)]"
              )}
            >
              {(view === "pretty" || view === "raw") && (
                <span className="absolute inset-x-0 bottom-0 h-[2px] bg-[var(--accent)]" />
              )}
              Body
            </button>
            <button
              type="button"
              role="tab"
              data-value="headers"
              aria-selected={view === "headers"}
              onClick={() => onViewChange("headers")}
              className={cx(
                "relative flex shrink-0 items-center gap-[5px] py-2 text-[10.5px] font-medium transition-colors",
                view === "headers"
                  ? "text-[var(--text-primary)]"
                  : "text-[var(--text-muted)] hover:text-[var(--text-primary)]"
              )}
            >
              {view === "headers" && (
                <span className="absolute inset-x-0 bottom-0 h-[2px] bg-[var(--accent)]" />
              )}
              Headers
              <span className="inline-grid h-4 min-w-4 place-items-center rounded-[3px] bg-[var(--bg-soft)] px-1 font-mono text-[9px] text-[var(--text-muted)]">
                {headerEntries.length}
              </span>
            </button>
            {jsonValid && (
              <button
                type="button"
                role="tab"
                data-value="structure"
                aria-selected={view === "structure"}
                onClick={() => onViewChange("structure")}
                className={cx(
                  "relative flex shrink-0 items-center gap-[5px] py-2 text-[10.5px] font-medium transition-colors",
                  view === "structure"
                    ? "text-[var(--text-primary)]"
                    : "text-[var(--text-muted)] hover:text-[var(--text-primary)]"
                )}
              >
                {view === "structure" && (
                  <span className="absolute inset-x-0 bottom-0 h-[2px] bg-[var(--accent)]" />
                )}
                Structure
              </button>
            )}
          </div>

          <div className="flex min-h-[38px] shrink-0 flex-wrap items-center justify-between gap-2 border-b border-[var(--border-default)] px-[13px] py-1">
            <div className="flex items-center gap-2">
              {(view === "pretty" || view === "raw") && (
                <Segmented
                  value={view}
                  onChange={onViewChange}
                  size="xs"
                  ariaLabel="Response body view"
                  options={[
                    { value: "pretty" as ResponseView, label: "Pretty" },
                    { value: "raw" as ResponseView, label: "Raw" },
                  ]}
                />
              )}
              {view === "headers" && (
                <div className="hidden items-center gap-1.5 rounded-[5px] border border-[var(--border-default)] bg-[var(--bg-app)] px-2 py-1 md:flex">
                  <Search size={11} className="text-[var(--text-faint)]" />
                  <input
                    value={headerFilter}
                    onChange={(event) => setHeaderFilter(event.target.value)}
                    placeholder="Filter headers"
                    aria-label="Filter response headers"
                    className="w-[130px] bg-transparent font-mono text-[10.5px] text-[var(--text-primary)] outline-none placeholder:text-[var(--text-faint)]"
                  />
                </div>
              )}
              {view === "structure" && (
                <span className="font-mono text-[9px] uppercase tracking-[0.1em] text-[var(--text-faint)]">
                  JSON structure
                </span>
              )}
            </div>
            <div className="flex items-center gap-1.5">
              {view !== "headers" && (
                <div className="hidden items-center gap-1.5 rounded-[5px] border border-[var(--border-default)] bg-[var(--bg-app)] px-2 py-1 md:flex">
                  <Search size={11} className="text-[var(--text-faint)]" />
                  <input
                    value={search}
                    onChange={(event) => setSearch(event.target.value)}
                    placeholder="Search body"
                    aria-label="Search response body"
                    className="w-[120px] bg-transparent font-mono text-[10.5px] text-[var(--text-primary)] outline-none placeholder:text-[var(--text-faint)]"
                  />
                </div>
              )}
              {(view === "pretty" || view === "raw") && (
                <IconButton
                  label={wrap ? "Disable wrapping" : "Wrap long lines"}
                  size={26}
                  active={wrap}
                  onClick={() => setWrap((prev) => !prev)}
                >
                  <WrapText size={13} />
                </IconButton>
              )}
              <span className="inline-flex items-center gap-1 rounded-[4px] border border-[var(--border-default)] px-[7px] py-[4px] font-mono text-[9px] uppercase tracking-[0.04em] text-[var(--text-muted)]">
                {view === "headers" ? (
                  <>{headerEntries.length} headers</>
                ) : jsonValid ? (
                  <>
                    <FileJson2 size={10} style={{ color: "var(--semantic-info)" }} />
                    JSON
                    <ChevronDown size={9} className="text-[var(--text-faint)]" />
                  </>
                ) : (
                  <>
                    Text
                    <ChevronDown size={9} className="text-[var(--text-faint)]" />
                  </>
                )}
              </span>
            </div>
          </div>
        </>
      )}

      <div className="relative min-h-0 flex-1 overflow-hidden">
        {activeLoading && (
          <div className="absolute inset-0 z-10 flex items-center justify-center bg-[color-mix(in_srgb,var(--bg-app)_78%,transparent)] backdrop-blur-[1px]">
            <div className="loading-scan relative flex items-center gap-2.5 rounded-[6px] border border-[var(--border-default)] bg-[var(--bg-surface)] px-3.5 py-2.5">
              <Spinner size={14} className="text-[var(--accent-ink)]" />
              <span className="font-mono text-[11px] uppercase tracking-[0.12em] text-[var(--text-secondary)]">
                Awaiting response
              </span>
            </div>
          </div>
        )}

        {!activeResponse ? (
          <EmptyState
            icon={<Inbox size={19} />}
            title="No response yet"
            description="Send the active request to capture status, timing, headers and the full payload. Diagnostics appear here."
          />
        ) : view === "headers" ? (
          <div className="h-full overflow-y-auto p-3">
            {headerEntries.length === 0 ? (
              <div className="rounded-[6px] border border-dashed border-[var(--border-default)] px-4 py-8 text-center">
                <Braces size={16} className="mx-auto mb-2 text-[var(--text-faint)]" />
                <p className="text-[12px] text-[var(--text-muted)]">
                  This response carried no headers.
                </p>
                <p className="mt-1 font-mono text-[10px] text-[var(--text-faint)]">
                  Upstream headers appear here when the proxy can expose them.
                </p>
              </div>
            ) : filteredHeaders.length === 0 ? (
              <p className="py-6 text-center text-[12px] text-[var(--text-muted)]">
                No headers match “{headerFilter}”.
              </p>
            ) : (
              <div className="space-y-4">
                {groupedHeaders.map(([group, items]) => {
                  const collapsed = collapsedGroups[group];
                  return (
                    <div key={group}>
                      <button
                        type="button"
                        onClick={() =>
                          setCollapsedGroups((prev) => ({
                            ...prev,
                            [group]: !prev[group],
                          }))
                        }
                        className="mb-1.5 flex w-full items-center gap-1.5 text-left"
                      >
                        {collapsed ? (
                          <ChevronRight size={11} className="text-[var(--text-faint)]" />
                        ) : (
                          <ChevronDown size={11} className="text-[var(--text-faint)]" />
                        )}
                        <span className="eyebrow">{group}</span>
                        <span className="font-mono text-[9.5px] text-[var(--text-faint)]">
                          {items.length}
                        </span>
                        <span className="ml-1 h-px flex-1 bg-[var(--border-subtle)]" />
                      </button>
                      {!collapsed && (
                        <div className="overflow-hidden rounded-[5px] border border-[var(--border-subtle)]">
                          {items.map(([key, value]) => (
                            <div
                              key={key}
                              className="grid grid-cols-[minmax(120px,0.7fr)_minmax(0,1.3fr)] border-b border-[var(--border-subtle)] last:border-b-0"
                            >
                              <span className="border-r border-[var(--border-subtle)] bg-[var(--bg-secondary)] px-2.5 py-1.5 font-mono text-[11px] text-[var(--semantic-info)]">
                                {key}
                              </span>
                              <span className="break-all px-2.5 py-1.5 font-mono text-[11px] text-[var(--text-secondary)]">
                                {value}
                              </span>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        ) : view === "structure" && jsonValid ? (
          <div className="h-full overflow-y-auto">
            <JsonTree value={parsed} query={search} />
          </div>
        ) : (
          <div className={cx("h-full overflow-auto bg-[var(--code-bg)]", wrap && "overflow-x-hidden")}>
            <CodeViewer
              code={displayed}
              language={jsonValid ? "json" : "raw"}
              searchQuery={search}
              wrap={wrap}
            />
          </div>
        )}
      </div>

      {activeResponse && (
        <div className="flex min-h-[38px] shrink-0 items-center justify-between border-t border-[var(--border-default)] px-[13px] text-[9.5px] text-[var(--text-muted)]">
          <span
            className="flex items-center gap-1.5 font-medium"
            style={{
              color:
                status >= 400 || status === 0
                  ? "var(--semantic-error)"
                  : "var(--semantic-success)",
            }}
          >
            <span
              className="h-[7px] w-[7px] rounded-full"
              style={{
                background:
                  status >= 400 || status === 0
                    ? "var(--semantic-error)"
                    : "var(--semantic-success)",
              }}
            />
            Request completed
          </span>
          <span>{headerEntries.length} headers</span>
        </div>
      )}
    </div>
  );
}
