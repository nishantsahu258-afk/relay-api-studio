"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import {
  AlertTriangle,
  ArrowUpRight,
  Bookmark,
  Braces,
  CheckCircle2,
  FileJson,
  ListFilter,
  MoreHorizontal,
  Plus,
  Trash2,
  X,
} from "lucide-react";
import {
  ApiRequestItem,
  AuthType,
  Method,
  RequestAuth,
} from "@/types/relay";
import {
  METHODS,
  METHOD_DESCRIPTION,
  METHOD_VAR,
} from "@/lib/constants";
import {
  maskSecret,
  resolveTemplate,
  unresolvedVariables,
} from "@/lib/interpolation";
import {
  parseQueryRows,
  setQueryRows,
} from "@/lib/url";
import { EMPTY_AUTH, useWorkspace } from "@/lib/workspace-store";
import { VariableEditor, VariableEditorHandle } from "@/components/ui/VariableEditor";
import { CustomSelect } from "@/components/ui/CustomSelect";
import { Check } from "@/components/ui/Check";
import { Segmented } from "@/components/ui/Segmented";
import { IconButton } from "@/components/ui/IconButton";
import { Spinner } from "@/components/ui/Spinner";
import { ContextMenu, MenuItem } from "@/components/ui/ContextMenu";
import { VariableChip } from "@/components/ui/VariableChip";
import { ConfirmDialog } from "@/components/ui/Dialogs";
import { cx } from "@/lib/cx";

type RequestTabKey = "params" | "headers" | "body" | "auth" | "docs";

const AUTH_OPTIONS: { value: AuthType; label: string; description: string }[] = [
  { value: "none", label: "No auth", description: "Send without credentials" },
  { value: "bearer", label: "Bearer token", description: "Authorization: Bearer …" },
  { value: "basic", label: "Basic auth", description: "Base64 username / password" },
  { value: "api-key", label: "API key", description: "Custom header or query key" },
];

function setAuth(request: ApiRequestItem, patch: Partial<RequestAuth>): RequestAuth {
  return { ...(request.auth ?? EMPTY_AUTH), ...patch };
}

export function RequestWorkspace() {
  const {
    activeTab,
    activeRequest,
    collections,
    activeEnv,
    activeLoading,
    activeDirty,
    updateDraft,
    saveActive,
    sendActive,
    duplicateRequest,
    deleteRequest,
    notify,
    focusUrlRequest,
  } = useWorkspace();

  const [section, setSection] = useState<RequestTabKey>("params");
  const [menu, setMenu] = useState<{ x: number; y: number } | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const urlEditorRef = useRef<VariableEditorHandle>(null);

  // The store does not expose the collection; derive it once and share below.
  const collection = useMemo(
    () => collections.find((item) => item.id === activeTab?.collectionId),
    [collections, activeTab?.collectionId]
  );

  const request = activeRequest;

  useEffect(() => {
    if (focusUrlRequest > 0) urlEditorRef.current?.focus();
  }, [focusUrlRequest]);

  const envVars = useMemo(() => {
    const map: Record<string, string> = {};
    activeEnv?.variables.forEach((variable) => {
      if (variable.enabled && variable.key.trim()) {
        map[variable.key] = variable.secret ? maskSecret(variable.value) : variable.value;
      }
    });
    return map;
  }, [activeEnv]);

  const unresolved = useMemo(() => {
    if (!request) return [] as string[];
    const names = new Set<string>(unresolvedVariables(request.url, activeEnv));
    request.headers.forEach((header) => {
      if (header.enabled === false || !header.key.trim()) return;
      unresolvedVariables(header.value, activeEnv).forEach((name) => names.add(name));
    });
    unresolvedVariables(request.body ?? "", activeEnv).forEach((name) => names.add(name));
    return Array.from(names);
  }, [request, activeEnv]);

  const resolvedUrl = useMemo(
    () => (request ? resolveTemplate(request.url, activeEnv) : ""),
    [request, activeEnv]
  );

  const queryRows = useMemo(
    () => (request ? parseQueryRows(request.url) : []),
    [request?.url]
  );

  const bodyCount = request?.body.trim() ? 1 : 0;
  const authCount = request?.auth && request.auth.type !== "none" ? 1 : 0;

  if (!request || !activeTab) {
    return <div className="flex flex-1" />;
  }

  const setUrl = (url: string) => updateDraft({ url });

  const writeQueryRows = (rows: { key: string; value: string }[]) => {
    updateDraft({ url: setQueryRows(request.url, rows) });
  };

  const updateHeader = (index: number, patch: Record<string, unknown>) => {
    updateDraft({
      headers: request.headers.map((header, idx) =>
        idx === index ? { ...header, ...patch } : header
      ),
    });
  };

  const setAuthField = (patch: Partial<RequestAuth>) => {
    updateDraft({ auth: setAuth(request, patch) });
  };

  const menuItems: MenuItem[] = [
    {
      id: "duplicate",
      label: "Duplicate request",
      onSelect: () => collection && duplicateRequest(collection.id, request),
    },
    {
      id: "copy-url",
      label: "Copy URL",
      onSelect: () => {
        navigator.clipboard?.writeText(request.url);
        notify("info", "Request URL copied");
      },
    },
    {
      id: "copy-resolved",
      label: "Copy resolved URL",
      hint: "env",
      onSelect: () => {
        navigator.clipboard?.writeText(resolvedUrl);
        notify("info", "Resolved URL copied");
      },
    },
    { id: "sep", label: "", separator: true },
    {
      id: "delete",
      label: "Delete request",
      danger: true,
      onSelect: () => setConfirmDelete(true),
    },
  ];

  return (
    <div className="flex h-full min-h-0 flex-col bg-[var(--bg-app)]">
      <div className="flex shrink-0 items-start justify-between gap-3 px-[19px] pb-[13px] pt-[17px]">
        <div className="min-w-0 flex-1">
          <input
            value={request.name}
            onChange={(event) => updateDraft({ name: event.target.value })}
            aria-label="Request name"
            className="w-full min-w-0 rounded-[4px] border border-transparent bg-transparent px-1 py-0.5 font-display text-[21px] font-bold leading-[1.15] tracking-[-0.05em] text-[var(--text-primary)] outline-none transition-colors hover:border-[var(--border-subtle)] hover:bg-[var(--bg-surface)] focus:border-[var(--border-accent)] focus:bg-[var(--bg-surface)]"
          />
          {request.description ? (
            <p className="mt-1 truncate text-[11px] text-[var(--text-muted)]">
              {request.description}
            </p>
          ) : null}
          <div className="mt-2 flex flex-wrap items-center gap-2">
            {unresolved.length > 0 ? (
              <div
                className="flex items-center gap-1.5 rounded-[4px] border border-[color-mix(in_srgb,var(--semantic-warning)_30%,transparent)] bg-[color-mix(in_srgb,var(--semantic-warning)_8%,transparent)] px-2 py-[3px] font-mono text-[10px] text-[var(--semantic-warning)]"
                data-tip="These tokens will not resolve in the active environment"
              >
                <AlertTriangle size={10} />
                {unresolved.length} unresolved
                <span className="hidden max-w-[220px] truncate opacity-80 sm:inline">
                  {unresolved.map((name) => `{{${name}}}`).join(" ")}
                </span>
              </div>
            ) : (
              <div className="hidden items-center gap-1.5 rounded-[4px] border border-[color-mix(in_srgb,var(--semantic-success)_24%,transparent)] bg-[color-mix(in_srgb,var(--semantic-success)_7%,transparent)] px-2 py-[3px] font-mono text-[10px] text-[var(--semantic-success)] sm:flex">
                <CheckCircle2 size={10} />
                all tokens resolve
              </div>
            )}
            <span className="request-resolved-url hidden max-w-[300px] truncate font-mono text-[10px] text-[var(--text-faint)] xl:inline">
              {resolvedUrl || "no target"}
            </span>
          </div>
        </div>
        <div className="flex shrink-0 items-center gap-[5px]">
          <button
            type="button"
            onClick={saveActive}
            className={cx(
              "btn btn-subtle relative h-[30px] px-2.5",
              activeDirty &&
                "border-[color-mix(in_srgb,var(--accent)_45%,transparent)] text-[var(--accent-ink)]"
            )}
            aria-label="Save request"
            data-tip={activeDirty ? "Save changes · ⌘S" : "Saved"}
          >
            <Bookmark
              size={13}
              fill={activeDirty ? "currentColor" : "none"}
              className={activeDirty ? "text-[var(--accent-ink)]" : "text-[var(--text-faint)]"}
            />
            Save
            {activeDirty && (
              <span className="h-1 w-1 rounded-full bg-[var(--accent)]" />
            )}
          </button>
          <button
            type="button"
            onClick={(event) => {
              const rect = event.currentTarget.getBoundingClientRect();
              setMenu({ x: rect.right - 210, y: rect.bottom + 5 });
            }}
            className="flex h-[30px] w-[30px] items-center justify-center rounded-[5px] border border-[var(--border-default)] bg-[var(--bg-surface)] text-[var(--text-muted)] transition-colors hover:text-[var(--text-primary)]"
            aria-label="Request actions"
          >
            <MoreHorizontal size={15} />
          </button>
        </div>
      </div>

      <div className="flex shrink-0 items-stretch gap-[7px] px-[19px] pb-[15px]">
        <div className="request-method-picker flex h-[37px] w-[84px] shrink-0 items-center rounded-[5px] border border-[var(--border-default)] bg-[var(--bg-surface)] px-2">
          <CustomSelect
            value={request.method}
            onChange={(method) => updateDraft({ method: method as Method })}
            ariaLabel="HTTP method"
            width={190}
            options={METHODS.map((method) => ({
              value: method,
              label: method,
              color: METHOD_VAR[method],
              description: METHOD_DESCRIPTION[method],
            }))}
            triggerClassName="w-full font-mono text-[11px] font-bold tracking-[0.02em]"
          />
        </div>

        <div className="flex h-[37px] min-w-0 flex-1 items-center gap-2 overflow-hidden rounded-[5px] border border-[var(--border-default)] bg-[var(--bg-surface)] px-2.5 transition-colors focus-within:border-[var(--border-accent)]">
          <ArrowUpRight
            size={13}
            className="shrink-0 text-[var(--text-faint)]"
            aria-hidden="true"
          />
          <VariableEditor
            ref={urlEditorRef}
            value={request.url}
            onChange={setUrl}
            envVars={envVars}
            variables={activeEnv?.variables}
            placeholder="{{base_url}}/resource"
            ariaLabel="Request URL"
            singleLine
            showPicker
            onSend={sendActive}
            autoFocus={false}
            className="[&_.cm-content]:!min-h-[35px] [&_.cm-content]:!py-[6px]"
          />
        </div>

        <button
          type="button"
          onClick={sendActive}
          disabled={activeLoading}
          className="flex h-[37px] shrink-0 items-center gap-2 rounded-[5px] border border-[var(--accent)] bg-[var(--accent)] px-3.5 text-[11.5px] font-bold text-[var(--accent-foreground)] transition-colors hover:border-[var(--accent-hover)] hover:bg-[var(--accent-hover)] disabled:opacity-70"
        >
          {activeLoading ? <Spinner size={13} /> : null}
          {activeLoading ? "Sending" : "Send"}
          {!activeLoading && <ArrowUpRight size={13} strokeWidth={2.4} />}
        </button>
      </div>

      <div className="flex min-h-[41px] shrink-0 items-stretch gap-[19px] border-b border-[var(--border-default)] bg-[var(--bg-app)] px-[19px]">
        <div className="no-scrollbar flex min-w-0 flex-1 items-stretch gap-[19px] overflow-x-auto">
          {(
            [
              { id: "params", label: "Params", count: queryRows.length },
              { id: "headers", label: "Headers", count: request.headers.length },
              { id: "body", label: "Body", count: bodyCount },
              { id: "auth", label: "Authorization", count: authCount },
              { id: "docs", label: "Docs", count: 0 },
            ] as { id: RequestTabKey; label: string; count: number }[]
          ).map((item) => {
            const active = section === item.id;
            return (
              <button
                key={item.id}
                type="button"
                data-section={item.id}
                onClick={() => setSection(item.id)}
                className={cx(
                  "relative flex shrink-0 items-center gap-[5px] py-2 text-[11px] font-medium transition-colors",
                  active
                    ? "text-[var(--text-primary)]"
                    : "text-[var(--text-muted)] hover:text-[var(--text-primary)]"
                )}
              >
                {active && (
                  <span className="absolute inset-x-0 bottom-0 h-[2px] bg-[var(--accent)]" />
                )}
                {item.label}
                {item.count > 0 && (
                  <span className="inline-grid h-4 min-w-4 place-items-center rounded-[3px] bg-[var(--bg-soft)] px-1 font-mono text-[9px] text-[var(--text-muted)]">
                    {item.count}
                  </span>
                )}
              </button>
            );
          })}
        </div>
        <div className="hidden shrink-0 items-center gap-[5px] self-center sm:flex">
          <span
            className={cx(
              "h-[5px] w-[5px] rounded-full",
              activeDirty ? "bg-[var(--semantic-warning)]" : "bg-[var(--semantic-success)]"
            )}
          />
          <span className="font-mono text-[9px] uppercase tracking-[0.12em] text-[var(--text-faint)]">
            {activeDirty ? "draft" : "saved"}
          </span>
        </div>
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto">
        {section === "params" && (
          <div className="p-[19px]">
            <div className="mb-[11px] flex items-end justify-between gap-3">
              <div>
                <h2 className="text-[12px] font-bold text-[var(--text-primary)]">
                  Query parameters
                </h2>
                <p className="mt-[3px] text-[9.5px] text-[var(--text-faint)]">
                  Rows are serialized directly into the URL. Tokens stay intact.
                </p>
              </div>
              <span className="shrink-0 font-mono text-[9px] uppercase tracking-[0.07em] text-[var(--text-muted)]">
                {queryRows.length} active
              </span>
            </div>

            {queryRows.length === 0 ? (
              <div className="rounded-[5px] border border-dashed border-[var(--border-default)] px-4 py-8 text-center">
                <ListFilter size={18} className="mx-auto mb-2 text-[var(--text-faint)]" />
                <p className="text-[12px] text-[var(--text-muted)]">
                  No query parameters on this URL.
                </p>
                <p className="mt-1 font-mono text-[10.5px] text-[var(--text-faint)]">
                  {resolvedUrl || "—"}
                </p>
                <button
                  type="button"
                  onClick={() =>
                    writeQueryRows([...queryRows, { key: "param", value: "" }])
                  }
                  className="btn btn-subtle mt-3 h-[28px] px-2.5 text-[10.5px]"
                >
                  <Plus size={11} className="text-[var(--accent-ink)]" /> Add parameter
                </button>
              </div>
            ) : (
              <div className="overflow-hidden rounded-[5px] border border-[var(--border-default)] bg-[var(--bg-surface)]">
                <div className="grid grid-cols-[35px_minmax(65px,0.72fr)_minmax(75px,1.05fr)_28px] items-center gap-2 border-b border-[var(--border-default)] bg-[var(--bg-elevated)] px-2 py-[7px]">
                  <span />
                  <span className="eyebrow">Key</span>
                  <span className="eyebrow">Value</span>
                  <span />
                </div>
                {queryRows.map((row, index) => (
                  <div
                    key={index}
                    className="grid grid-cols-[35px_minmax(65px,0.72fr)_minmax(75px,1.05fr)_28px] items-start gap-2 border-b border-[var(--border-subtle)] px-2 py-1 hover:bg-[var(--bg-hover)]"
                  >
                    <span className="pt-2 text-center font-mono text-[9.5px] text-[var(--text-faint)]">
                      {index + 1}
                    </span>
                    <input
                      value={row.key}
                      onChange={(event) =>
                        writeQueryRows(
                          queryRows.map((item, idx) =>
                            idx === index ? { ...item, key: event.target.value } : item
                          )
                        )
                      }
                      placeholder="key"
                      aria-label={`Query key ${index + 1}`}
                      className="field field-bare field-mono min-w-0"
                    />
                    <div className="min-w-0 rounded-[4px] border border-transparent transition-colors focus-within:border-[var(--border-accent)] focus-within:bg-[var(--bg-surface)]">
                      <VariableEditor
                        value={row.value}
                        onChange={(value) =>
                          writeQueryRows(
                            queryRows.map((item, idx) =>
                              idx === index ? { ...item, value } : item
                            )
                          )
                        }
                        envVars={envVars}
                        variables={activeEnv?.variables}
                        placeholder="value"
                        ariaLabel={`Query value ${index + 1}`}
                        singleLine
                        className="[&_.cm-content]:!min-h-[28px] [&_.cm-content]:!py-[5px] [&_.cm-content]:!text-[12px]"
                      />
                    </div>
                    <IconButton
                      label={`Remove parameter ${row.key || index + 1}`}
                      size={26}
                      tone="danger"
                      onClick={() => writeQueryRows(queryRows.filter((_, idx) => idx !== index))}
                    >
                      <X size={12} />
                    </IconButton>
                  </div>
                ))}
                <button
                  type="button"
                  onClick={() =>
                    writeQueryRows([...queryRows, { key: "param", value: "" }])
                  }
                  className="flex min-h-[34px] w-full items-center gap-2 bg-[var(--bg-surface)] px-2.5 text-[10.5px] text-[var(--text-muted)] transition-colors hover:text-[var(--text-primary)]"
                >
                  <Plus size={13} className="text-[var(--accent-ink)]" /> Add parameter
                </button>
              </div>
            )}
          </div>
        )}

        {section === "headers" && (
          <div className="p-[19px]">
            <div className="mb-[11px] flex items-end justify-between gap-3">
              <div>
                <h2 className="text-[12px] font-bold text-[var(--text-primary)]">
                  Request headers
                </h2>
                <p className="mt-[3px] text-[9.5px] text-[var(--text-faint)]">
                  Values may interpolate environment tokens. Disabled rows stay saved.
                </p>
              </div>
              <span className="shrink-0 font-mono text-[9px] uppercase tracking-[0.07em] text-[var(--text-muted)]">
                {request.headers.filter((header) => header.enabled !== false).length} active
              </span>
            </div>

            {request.headers.length === 0 ? (
              <div className="rounded-[5px] border border-dashed border-[var(--border-default)] px-4 py-8 text-center">
                <Braces size={18} className="mx-auto mb-2 text-[var(--text-faint)]" />
                <p className="text-[12px] text-[var(--text-muted)]">
                  No headers configured. Accept: application/json is often expected.
                </p>
                <button
                  type="button"
                  onClick={() =>
                    updateDraft({
                      headers: [...request.headers, { key: "", value: "", enabled: true }],
                    })
                  }
                  className="btn btn-subtle mt-3 h-[28px] px-2.5 text-[10.5px]"
                >
                  <Plus size={11} className="text-[var(--accent-ink)]" /> Add header
                </button>
              </div>
            ) : (
              <div className="overflow-hidden rounded-[5px] border border-[var(--border-default)] bg-[var(--bg-surface)]">
                <div className="grid grid-cols-[35px_minmax(65px,0.72fr)_minmax(75px,1.05fr)_28px] items-center gap-2 border-b border-[var(--border-default)] bg-[var(--bg-elevated)] px-2 py-[7px]">
                  <span />
                  <span className="eyebrow">Header</span>
                  <span className="eyebrow">Value</span>
                  <span />
                </div>
                {request.headers.map((header, index) => (
                  <div
                    key={index}
                    className={cx(
                      "grid grid-cols-[35px_minmax(65px,0.72fr)_minmax(75px,1.05fr)_28px] items-start gap-2 border-b border-[var(--border-subtle)] px-2 py-1 hover:bg-[var(--bg-hover)]",
                      header.enabled === false && "opacity-50"
                    )}
                  >
                    <div className="pt-1.5">
                      <Check
                        checked={header.enabled !== false}
                        onChange={(checked) => updateHeader(index, { enabled: checked })}
                        label={undefined}
                      />
                    </div>
                    <input
                      value={header.key}
                      onChange={(event) => updateHeader(index, { key: event.target.value })}
                      placeholder="Header-Name"
                      aria-label={`Header name ${index + 1}`}
                      className="field field-bare field-mono min-w-0"
                    />
                    <div className="min-w-0 rounded-[4px] border border-transparent transition-colors focus-within:border-[var(--border-accent)] focus-within:bg-[var(--bg-surface)]">
                      <VariableEditor
                        value={header.value}
                        onChange={(value) => updateHeader(index, { value })}
                        envVars={envVars}
                        variables={activeEnv?.variables}
                        placeholder="value"
                        ariaLabel={`Header value ${index + 1}`}
                        singleLine
                        className="[&_.cm-content]:!min-h-[28px] [&_.cm-content]:!py-[5px] [&_.cm-content]:!text-[12px]"
                      />
                    </div>
                    <IconButton
                      label="Remove header"
                      size={26}
                      tone="danger"
                      onClick={() =>
                        updateDraft({
                          headers: request.headers.filter((_, idx) => idx !== index),
                        })
                      }
                    >
                      <Trash2 size={12} />
                    </IconButton>
                  </div>
                ))}
                <button
                  type="button"
                  onClick={() =>
                    updateDraft({
                      headers: [...request.headers, { key: "", value: "", enabled: true }],
                    })
                  }
                  className="flex min-h-[34px] w-full items-center gap-2 bg-[var(--bg-surface)] px-2.5 text-[10.5px] text-[var(--text-muted)] transition-colors hover:text-[var(--text-primary)]"
                >
                  <Plus size={13} className="text-[var(--accent-ink)]" /> Add header
                </button>
              </div>
            )}
          </div>
        )}

        {section === "body" && (
          <div className="flex h-full min-h-[220px] flex-col p-[19px]">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Segmented
                  value={request.bodyType ?? "none"}
                  onChange={(value) => updateDraft({ bodyType: value })}
                  options={[
                    { value: "none", label: "None" },
                    { value: "json", label: "JSON" },
                    { value: "text", label: "Text" },
                  ]}
                  ariaLabel="Body type"
                />
                <span className="hidden font-mono text-[10px] text-[var(--text-faint)] sm:inline">
                  {request.body.length} chars
                </span>
              </div>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  disabled={(request.bodyType ?? "none") === "none"}
                  onClick={() => {
                    try {
                      updateDraft({
                        body: JSON.stringify(JSON.parse(request.body), null, 2),
                        bodyType: "json",
                      });
                      notify("info", "Body formatted");
                    } catch {
                      notify("error", "Body is not valid JSON");
                    }
                  }}
                  className="btn btn-subtle h-[28px] px-2.5 text-[10.5px]"
                >
                  <FileJson size={11} /> Format JSON
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const sample = JSON.stringify(
                      { key: "value", nested: { enabled: true }, count: 1 },
                      null,
                      2
                    );
                    updateDraft({ body: sample, bodyType: "json" });
                  }}
                  className="btn btn-subtle h-[28px] px-2.5 text-[10.5px]"
                >
                  Use sample
                </button>
              </div>
            </div>

            {(request.bodyType ?? "none") === "none" ? (
              <div className="flex flex-1 flex-col items-center justify-center rounded-[5px] border border-dashed border-[var(--border-default)] px-6 py-10 text-center">
                <Braces size={20} className="mb-2.5 text-[var(--text-faint)]" />
                <p className="text-[12.5px] text-[var(--text-muted)]">
                  This request sends no body.
                </p>
                <button
                  type="button"
                  onClick={() => updateDraft({ bodyType: "json" })}
                  className="mt-3 rounded-[4px] border border-[var(--border-accent)] px-2.5 py-1.5 text-[11.5px] font-medium text-[var(--accent-ink)] transition-colors hover:bg-[var(--bg-active)]"
                >
                  Attach a JSON body
                </button>
              </div>
            ) : (
              <div className="min-h-[180px] flex-1 overflow-hidden rounded-[5px] border border-[var(--border-default)] bg-[var(--code-bg)] focus-within:border-[var(--border-accent)]">
                <VariableEditor
                  value={request.body}
                  onChange={(body) => updateDraft({ body })}
                  envVars={envVars}
                  variables={activeEnv?.variables}
                  placeholder={
                    request.bodyType === "json"
                      ? '{\n  "key": "{{variable}}"\n}'
                      : "Raw body content"
                  }
                  ariaLabel="Request body"
                  singleLine={false}
                  code={request.bodyType === "json"}
                  minHeight={190}
                  className="h-full"
                />
              </div>
            )}
          </div>
        )}

        {section === "auth" && (
          <div className="p-[19px]">
            <div className="mb-[11px] flex flex-wrap items-end justify-between gap-3">
              <div>
                <h2 className="text-[12px] font-bold text-[var(--text-primary)]">
                  Authorization
                </h2>
                <p className="mt-[3px] text-[9.5px] text-[var(--text-faint)]">
                  Credentials are resolved from the active environment at send time.
                </p>
              </div>
              <CustomSelect
                value={request.auth?.type ?? "none"}
                onChange={(value) => setAuthField({ type: value as AuthType })}
                ariaLabel="Auth type"
                width={230}
                options={AUTH_OPTIONS.map((option) => ({
                  value: option.value,
                  label: option.label,
                  description: option.description,
                }))}
                triggerClassName="h-[30px] w-[150px] justify-between rounded-[4px] border border-[var(--border-default)] bg-[var(--bg-surface)] px-2.5 text-[12px] text-[var(--text-secondary)] hover:border-[var(--border-strong)]"
              />
            </div>

            {(request.auth?.type ?? "none") === "none" ? (
              <div className="flex items-center gap-3 rounded-[5px] border border-dashed border-[var(--border-default)] px-4 py-6">
                <div className="flex h-9 w-9 items-center justify-center rounded-full border border-[var(--border-subtle)] text-[var(--text-faint)]">
                  <Braces size={15} />
                </div>
                <div>
                  <p className="text-[12.5px] text-[var(--text-secondary)]">
                    No authorization is attached.
                  </p>
                  <p className="mt-0.5 font-mono text-[10.5px] text-[var(--text-faint)]">
                    Header rows can still carry Authorization manually.
                  </p>
                </div>
              </div>
            ) : (
              <div className="max-w-[620px] space-y-4 rounded-[5px] border border-[var(--border-default)] bg-[var(--bg-surface)] p-4">
                {request.auth?.type === "bearer" && (
                  <label className="block">
                    <span className="eyebrow mb-2 block">Bearer token</span>
                    <div className="rounded-[4px] border border-[var(--border-default)] focus-within:border-[var(--border-accent)]">
                      <VariableEditor
                        value={request.auth?.token ?? ""}
                        onChange={(token) => setAuthField({ token })}
                        envVars={envVars}
                        variables={activeEnv?.variables}
                        placeholder="{{api_token}}"
                        ariaLabel="Bearer token"
                        singleLine
                      />
                    </div>
                    <span className="mt-1.5 block font-mono text-[10px] text-[var(--text-faint)]">
                      Sent as Authorization: Bearer &lt;token&gt;
                    </span>
                  </label>
                )}

                {request.auth?.type === "basic" && (
                  <div className="grid gap-3 sm:grid-cols-2">
                    <label className="block">
                      <span className="eyebrow mb-2 block">Username</span>
                      <div className="rounded-[4px] border border-[var(--border-default)] focus-within:border-[var(--border-accent)]">
                        <VariableEditor
                          value={request.auth?.username ?? ""}
                          onChange={(username) => setAuthField({ username })}
                          envVars={envVars}
                          variables={activeEnv?.variables}
                          placeholder="operator"
                          ariaLabel="Basic username"
                          singleLine
                        />
                      </div>
                    </label>
                    <label className="block">
                      <span className="eyebrow mb-2 block">Password</span>
                      <div className="rounded-[4px] border border-[var(--border-default)] focus-within:border-[var(--border-accent)]">
                        <VariableEditor
                          value={request.auth?.password ?? ""}
                          onChange={(password) => setAuthField({ password })}
                          envVars={envVars}
                          variables={activeEnv?.variables}
                          placeholder="{{secret}}"
                          ariaLabel="Basic password"
                          singleLine
                        />
                      </div>
                    </label>
                  </div>
                )}

                {request.auth?.type === "api-key" && (
                  <div className="space-y-3">
                    <div className="grid gap-3 sm:grid-cols-2">
                      <label className="block">
                        <span className="eyebrow mb-2 block">Key</span>
                        <input
                          value={request.auth?.key ?? ""}
                          onChange={(event) => setAuthField({ key: event.target.value })}
                          placeholder="X-Api-Key"
                          className="field field-mono"
                        />
                      </label>
                      <label className="block">
                        <span className="eyebrow mb-2 block">Value</span>
                        <div className="rounded-[4px] border border-[var(--border-default)] focus-within:border-[var(--border-accent)]">
                          <VariableEditor
                            value={request.auth?.value ?? ""}
                            onChange={(value) => setAuthField({ value })}
                            envVars={envVars}
                            variables={activeEnv?.variables}
                            placeholder="{{api_token}}"
                            ariaLabel="API key value"
                            singleLine
                          />
                        </div>
                      </label>
                    </div>
                    <div>
                      <span className="eyebrow mb-2 block">Add to</span>
                      <Segmented
                        value={request.auth?.addTo ?? "header"}
                        onChange={(addTo) => setAuthField({ addTo })}
                        options={[
                          { value: "header", label: "Header" },
                          { value: "query", label: "Query param" },
                        ]}
                        ariaLabel="API key placement"
                      />
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>
        )}

        {section === "docs" && (
          <div className="grid gap-4 p-[19px] lg:grid-cols-[minmax(0,1fr)_260px]">
            <div>
              <h2 className="mb-2.5 text-[12px] font-bold text-[var(--text-primary)]">
                Documentation
              </h2>
              <textarea
                value={request.description ?? ""}
                onChange={(event) => updateDraft({ description: event.target.value })}
                placeholder="What does this request observe? Include expected responses, auth requirements, and field notes."
                className="field min-h-[190px] resize-y leading-relaxed"
              />
            </div>
            <div className="space-y-3">
              <div className="rounded-[5px] border border-[var(--border-default)] bg-[var(--bg-surface)] p-3">
                <div className="eyebrow mb-2">Fingerprint</div>
                <dl className="space-y-2 font-mono text-[10.5px]">
                  <div className="flex items-baseline justify-between gap-3">
                    <dt className="text-[var(--text-faint)]">request</dt>
                    <dd className="truncate text-[var(--text-secondary)]">{request.id}</dd>
                  </div>
                  <div className="flex items-baseline justify-between gap-3">
                    <dt className="text-[var(--text-faint)]">method</dt>
                    <dd style={{ color: METHOD_VAR[request.method] }}>{request.method}</dd>
                  </div>
                  <div className="flex items-baseline justify-between gap-3">
                    <dt className="text-[var(--text-faint)]">collection</dt>
                    <dd className="truncate text-[var(--text-secondary)]">
                      {collection?.name ?? "unsaved"}
                    </dd>
                  </div>
                  <div className="flex items-baseline justify-between gap-3">
                    <dt className="text-[var(--text-faint)]">headers</dt>
                    <dd className="text-[var(--text-secondary)]">{request.headers.length}</dd>
                  </div>
                </dl>
              </div>
              <div className="rounded-[5px] border border-[var(--border-default)] bg-[var(--bg-surface)] p-3">
                <div className="eyebrow mb-2">Resolved target</div>
                <p className="break-all font-mono text-[10.5px] leading-relaxed text-[var(--text-muted)]">
                  {resolvedUrl || "—"}
                </p>
              </div>
              {unresolved.length > 0 && (
                <div className="rounded-[6px] border border-[color-mix(in_srgb,var(--semantic-warning)_26%,transparent)] bg-[color-mix(in_srgb,var(--semantic-warning)_7%,transparent)] p-3">
                  <div className="mb-1.5 flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-[0.1em] text-[var(--semantic-warning)]">
                    <AlertTriangle size={10} /> unresolved
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {unresolved.map((name) => (
                      <VariableChip key={name} name={name} resolved={false} size="xs" />
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>
        )}
      </div>

      <ContextMenu
        open={menu !== null}
        x={menu?.x ?? 0}
        y={menu?.y ?? 0}
        items={menuItems}
        onClose={() => setMenu(null)}
        header={request.name}
      />

      <ConfirmDialog
        open={confirmDelete}
        onClose={() => setConfirmDelete(false)}
        title="Delete request?"
        description={`“${request.name}” will be removed from “${
          collection?.name ?? "this workspace"
        }”. This cannot be undone.`}
        confirmLabel="Delete request"
        tone="danger"
        onConfirm={() => collection && deleteRequest(collection.id, request.id)}
      />
    </div>
  );
}
