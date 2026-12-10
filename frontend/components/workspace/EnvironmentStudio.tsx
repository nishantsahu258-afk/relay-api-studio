"use client";

import { useMemo, useState } from "react";
import {
  Braces,
  Check,
  Copy,
  Eye,
  EyeOff,
  Globe2,
  Plus,
  Search,
  ShieldAlert,
  ShieldCheck,
  Trash2,
  X,
} from "lucide-react";
import { Environment, EnvVariable } from "@/types/relay";
import { useWorkspace } from "@/lib/workspace-store";
import { variableNames } from "@/lib/interpolation";
import { IconButton } from "@/components/ui/IconButton";
import { ConfirmDialog, PromptDialog } from "@/components/ui/Dialogs";
import { EmptyState } from "@/components/ui/EmptyState";
import { cx } from "@/lib/cx";

const SWATCHES = ["#c8ef59", "#8bd39a", "#e8b96c", "#e68d83", "#8fbce3", "#d7a2d1"];

export function EnvironmentStudio() {
  const {
    environments,
    activeEnvId,
    setActiveEnvId,
    collections,
    activeEnv,
    createEnvironment,
    updateEnvironment,
    deleteEnvironment,
    notify,
  } = useWorkspace();

  const [editingId, setEditingId] = useState<string>(activeEnvId);
  const [query, setQuery] = useState("");
  const [reveal, setReveal] = useState<Record<string, boolean>>({});
  const [prompt, setPrompt] = useState<"create" | "rename" | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [confirmVariable, setConfirmVariable] = useState<EnvVariable | null>(null);

  const editing =
    environments.find((environment) => environment.id === editingId) ??
    environments[0];

  const usage = useMemo(() => {
    const map = new Map<string, string[]>();
    collections.forEach((collection) => {
      collection.requests.forEach((request) => {
        const text = `${request.url}\n${request.body}\n${request.headers
          .map((header) => header.value)
          .join("\n")}`;
        variableNames(text).forEach((name) => {
          const label = `${collection.name} / ${request.name}`;
          map.set(name, Array.from(new Set([...(map.get(name) ?? []), label])));
        });
      });
    });
    return map;
  }, [collections]);

  const variables = useMemo(() => {
    if (!editing) return [];
    const needle = query.trim().toLowerCase();
    if (!needle) return editing.variables;
    return editing.variables.filter(
      (variable) =>
        variable.key.toLowerCase().includes(needle) ||
        variable.value.toLowerCase().includes(needle) ||
        (variable.description ?? "").toLowerCase().includes(needle)
    );
  }, [editing, query]);

  if (!editing) return null;

  const mutate = (updater: (environment: Environment) => Environment) => {
    updateEnvironment(editing.id, updater);
  };

  const updateVariable = (id: string, patch: Partial<EnvVariable>) => {
    mutate((environment) => ({
      ...environment,
      variables: environment.variables.map((variable) =>
        variable.id === id ? { ...variable, ...patch } : variable
      ),
    }));
  };

  const addVariable = () => {
    const id = `var-${Date.now().toString(36)}-${Math.random()
      .toString(36)
      .slice(2, 5)}`;
    mutate((environment) => ({
      ...environment,
      variables: [
        ...environment.variables,
        {
          id,
          key: "",
          value: "",
          secret: false,
          enabled: true,
          description: "",
        },
      ],
    }));
  };

  const duplicateVariable = (variable: EnvVariable) => {
    mutate((environment) => ({
      ...environment,
      variables: [
        ...environment.variables,
        {
          ...variable,
          id: `var-${Date.now().toString(36)}-${Math.random()
            .toString(36)
            .slice(2, 5)}`,
          key: `${variable.key}_copy`,
        },
      ],
    }));
    notify("info", "Variable duplicated");
  };

  const secretCount = editing.variables.filter((variable) => variable.secret).length;
  const activeCount = editing.variables.filter(
    (variable) => variable.enabled && variable.key.trim()
  ).length;

  return (
    <div className="flex h-full min-h-0 flex-col overflow-hidden lg:flex-row">
      <aside className="hidden w-[236px] shrink-0 flex-col border-r border-[var(--border-subtle)] bg-[var(--bg-secondary)] lg:flex">
        <div className="flex h-[42px] shrink-0 items-center justify-between border-b border-[var(--border-subtle)] px-3">
          <div className="flex items-center gap-2">
            <span className="eyebrow">Environments</span>
            <span className="rounded-[3px] border border-[var(--border-subtle)] bg-[var(--bg-app)] px-1.5 py-[1px] font-mono text-[9.5px] text-[var(--text-faint)]">
              {environments.length}
            </span>
          </div>
          <IconButton label="New environment" size={26} onClick={() => setPrompt("create")}>
            <Plus size={14} />
          </IconButton>
        </div>

        <div className="flex-1 space-y-1 overflow-y-auto p-2">
          {environments.map((environment) => {
            const selected = environment.id === editing.id;
            const isActive = environment.id === activeEnvId;
            return (
              <button
                key={environment.id}
                type="button"
                onClick={() => setEditingId(environment.id)}
                className={cx(
                  "group flex w-full items-center gap-2.5 rounded-[4px] px-2.5 py-2 text-left transition-colors",
                  selected
                    ? "bg-[var(--bg-active)]"
                    : "hover:bg-[var(--bg-hover)]"
                )}
              >
                <span
                  className="h-6 w-[3px] shrink-0 rounded-full"
                  style={{ background: environment.color }}
                />
                <span className="min-w-0 flex-1">
                  <span
                    className={cx(
                      "block truncate text-[12.5px] font-medium",
                      selected
                        ? "text-[var(--text-primary)]"
                        : "text-[var(--text-secondary)]"
                    )}
                  >
                    {environment.name}
                  </span>
                  <span className="mt-0.5 block font-mono text-[9.5px] text-[var(--text-faint)]">
                    {environment.variables.length} variables
                  </span>
                </span>
                {isActive ? (
                  <span className="flex items-center gap-1 rounded-[3px] border border-[var(--border-accent)] px-1.5 py-[1px] font-mono text-[8.5px] uppercase tracking-[0.08em] text-[var(--accent-ink)]">
                    <span className="h-1 w-1 rounded-full bg-[var(--accent)]" />
                    live
                  </span>
                ) : (
                  <span className="font-mono text-[9px] uppercase tracking-[0.06em] text-[var(--text-faint)] opacity-0 transition-opacity group-hover:opacity-100">
                    set
                  </span>
                )}
              </button>
            );
          })}
        </div>

        <div className="shrink-0 border-t border-[var(--border-subtle)] p-2.5">
          <div className="rounded-[5px] border border-[var(--border-subtle)] bg-[var(--bg-app)] p-2.5">
            <div className="flex items-center justify-between">
              <span className="font-mono text-[9px] uppercase tracking-[0.12em] text-[var(--text-faint)]">
                active resolution
              </span>
              <Globe2 size={11} className="text-[var(--accent-ink)]" />
            </div>
            <div className="mt-1.5 truncate text-[12px] font-medium text-[var(--text-primary)]">
              {activeEnv?.name ?? "none"}
            </div>
            <div className="mt-0.5 font-mono text-[9.5px] text-[var(--text-faint)]">
              {activeEnv?.variables.filter((v) => v.enabled && v.key).length ?? 0} tokens bound
            </div>
          </div>
        </div>
      </aside>

      <div className="flex-1 overflow-y-auto">
        <div className="no-scrollbar flex items-center gap-1.5 overflow-x-auto border-b border-[var(--border-subtle)] bg-[var(--bg-app)] px-3 py-2 lg:hidden">
          {environments.map((environment) => {
            const selected = environment.id === editing.id;
            return (
              <button
                key={environment.id}
                type="button"
                onClick={() => setEditingId(environment.id)}
                aria-pressed={selected}
                className={cx(
                  "flex shrink-0 items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] transition-colors",
                  selected
                    ? "border-[var(--border-accent)] bg-[var(--bg-active)] text-[var(--text-primary)]"
                    : "border-[var(--border-subtle)] text-[var(--text-secondary)]"
                )}
              >
                <span
                  className="h-1.5 w-1.5 shrink-0 rounded-full"
                  style={{ background: environment.color }}
                />
                {environment.name}
                {environment.id === activeEnvId && (
                  <span className="font-mono text-[8.5px] uppercase tracking-[0.08em] text-[var(--accent-ink)]">
                    live
                  </span>
                )}
              </button>
            );
          })}
          <button
            type="button"
            onClick={() => setPrompt("create")}
            className="flex shrink-0 items-center gap-1 rounded-full border border-dashed border-[var(--border-default)] px-2.5 py-1 text-[11px] text-[var(--text-muted)] transition-colors hover:border-[var(--border-accent)] hover:text-[var(--text-primary)]"
          >
            <Plus size={11} /> New
          </button>
        </div>
        <div className="border-b border-[var(--border-default)] bg-[var(--bg-secondary)] px-4 py-3.5 lg:px-6">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="flex min-w-0 items-start gap-3.5">
              <div
                className="mt-1 flex h-10 w-10 shrink-0 items-center justify-center rounded-[6px] border"
                style={{
                  borderColor: `color-mix(in srgb, ${editing.color} 35%, transparent)`,
                  background: `color-mix(in srgb, ${editing.color} 10%, transparent)`,
                  color: editing.color,
                }}
              >
                <Globe2 size={17} />
              </div>
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <h1 className="font-display text-[20px] font-semibold tracking-[-0.025em] text-[var(--text-primary)]">
                    {editing.name}
                  </h1>
                  {editing.id === activeEnvId ? (
                    <span className="rounded-[3px] border border-[var(--border-accent)] bg-[var(--bg-active)] px-1.5 py-[1px] font-mono text-[9px] uppercase tracking-[0.08em] text-[var(--accent-ink)]">
                      active
                    </span>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setActiveEnvId(editing.id)}
                      className="rounded-[3px] border border-[var(--border-default)] px-1.5 py-[1px] font-mono text-[9px] uppercase tracking-[0.08em] text-[var(--text-muted)] transition-colors hover:border-[var(--border-accent)] hover:text-[var(--accent-ink)]"
                    >
                      set active
                    </button>
                  )}
                </div>
                <p className="mt-1 font-mono text-[10.5px] text-[var(--text-faint)]">
                  {variables.length} shown · {activeCount} bound · {secretCount} secret ·{" "}
                  {editing.variables.filter((v) => !v.enabled).length} disabled
                </p>
              </div>
            </div>

            <div className="flex items-center gap-1.5">
              <PromptDialog
                key={editing.id}
                open={prompt === "rename"}
                onClose={() => setPrompt(null)}
                title="Rename environment"
                label="Environment name"
                initialValue={editing.name}
                confirmLabel="Save name"
                onSubmit={(name) => {
                  mutate((environment) => ({ ...environment, name }));
                  notify("success", "Environment renamed");
                }}
              />
              <button
                type="button"
                onClick={() => setPrompt("rename")}
                className="btn btn-subtle h-[30px] px-2.5 text-[11px]"
              >
                Rename
              </button>
              <button
                type="button"
                onClick={() => setActiveEnvId(editing.id)}
                disabled={editing.id === activeEnvId}
                className="btn btn-primary h-[30px] px-2.5 text-[11px]"
              >
                Use environment
              </button>
              <IconButton
                label="Delete environment"
                size={28}
                tone="danger"
                onClick={() => setConfirmDelete(true)}
              >
                <Trash2 size={13} />
              </IconButton>
            </div>
          </div>

          <div className="mt-3 flex flex-wrap items-center gap-2">
            <span className="font-mono text-[9px] uppercase tracking-[0.12em] text-[var(--text-faint)]">
              marker
            </span>
            {SWATCHES.map((color) => (
              <button
                key={color}
                type="button"
                aria-label={`Use ${color}`}
                onClick={() =>
                  mutate((environment) => ({ ...environment, color }))
                }
                className={cx(
                  "h-4 w-4 rounded-full border transition-transform hover:scale-110",
                  editing.color === color
                    ? "border-[var(--text-primary)]"
                    : "border-transparent"
                )}
                style={{ background: color }}
              >
                {editing.color === color && (
                  <Check size={9} className="mx-auto text-[var(--accent-foreground)]" strokeWidth={3} />
                )}
              </button>
            ))}
            <span className="ml-1 h-4 w-px bg-[var(--border-subtle)]" />
            <div className="flex min-w-[180px] flex-1 items-center gap-2 rounded-[4px] border border-[var(--border-subtle)] bg-[var(--bg-app)] px-2 py-1">
              <Search size={11} className="text-[var(--text-faint)]" />
              <input
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder="Filter variables"
                aria-label="Filter environment variables"
                className="w-full bg-transparent font-mono text-[11px] text-[var(--text-primary)] outline-none placeholder:text-[var(--text-faint)]"
              />
              {query && (
                <button
                  type="button"
                  onClick={() => setQuery("")}
                  aria-label="Clear filter"
                  className="text-[var(--text-faint)] hover:text-[var(--text-primary)]"
                >
                  <X size={10} />
                </button>
              )}
            </div>
            <button
              type="button"
              onClick={addVariable}
              className="flex items-center gap-1.5 rounded-[4px] border border-[var(--border-default)] px-2.5 py-1.5 text-[11.5px] font-medium text-[var(--text-secondary)] transition-colors hover:border-[var(--border-accent)] hover:text-[var(--text-primary)]"
            >
              <Plus size={11} /> New variable
            </button>
          </div>
        </div>

        <div className="p-4 lg:p-6">
          {editing.variables.length === 0 ? (
            <EmptyState
              icon={<Braces size={18} />}
              title="This environment has no variables"
              description="Bind base URLs, tokens and identifiers here. Any {{token}} typed into a request resolves against the active environment."
              action={
                <button
                  type="button"
                  onClick={addVariable}
                  className="rounded-[4px] bg-[var(--accent)] px-3 py-1.5 text-[11.5px] font-semibold text-[var(--accent-foreground)]"
                >
                  Add first variable
                </button>
              }
            />
          ) : variables.length === 0 ? (
            <p className="py-10 text-center text-[12px] text-[var(--text-muted)]">
              No variables match “{query}”.
            </p>
          ) : (
            <div className="overflow-hidden rounded-[6px] border border-[var(--border-subtle)]">
              <div className="hidden grid-cols-[28px_minmax(120px,0.7fr)_minmax(0,1fr)_minmax(100px,0.6fr)_62px_36px] items-center gap-2 border-b border-[var(--border-default)] bg-[var(--bg-elevated)] px-2.5 py-1.5 md:grid">
                <span />
                <span className="eyebrow">Key</span>
                <span className="eyebrow">Value</span>
                <span className="eyebrow">Used by</span>
                <span className="eyebrow text-center">Secret</span>
                <span />
              </div>
              {variables.map((variable) => {
                const isRevealed = reveal[variable.id];
                const used = usage.get(variable.key) ?? [];
                return (
                  <div
                    key={variable.id}
                    className={cx(
                      "grid grid-cols-1 gap-2 border-b border-[var(--border-subtle)] px-2.5 py-2.5 last:border-b-0 md:grid-cols-[28px_minmax(120px,0.7fr)_minmax(0,1fr)_minmax(100px,0.6fr)_62px_36px] md:items-center",
                      !variable.enabled && "opacity-55"
                    )}
                  >
                    <div className="hidden justify-center md:flex">
                      <button
                        type="button"
                        role="switch"
                        aria-checked={variable.enabled}
                        aria-label={`Toggle ${variable.key || "variable"}`}
                        onClick={() => updateVariable(variable.id, { enabled: !variable.enabled })}
                        className={cx(
                          "flex h-[15px] w-[26px] items-center rounded-full p-[2px] transition-colors",
                          variable.enabled
                            ? "bg-[var(--accent)]"
                            : "border border-[var(--border-default)] bg-[var(--bg-elevated)]"
                        )}
                      >
                        <span
                          className={cx(
                            "h-[11px] w-[11px] rounded-full transition-transform",
                            variable.enabled
                              ? "translate-x-[11px] bg-[var(--accent-foreground)]"
                              : "bg-[var(--text-muted)]"
                          )}
                        />
                      </button>
                    </div>

                    <input
                      value={variable.key}
                      onChange={(event) => updateVariable(variable.id, { key: event.target.value })}
                      placeholder="variable_name"
                      aria-label="Variable key"
                      className="field field-bare field-mono min-w-0 !text-[12px]"
                    />

                    <div className="min-w-0">
                      <div className="flex items-center gap-1">
                        <input
                          type={variable.secret && !isRevealed ? "password" : "text"}
                          value={variable.value}
                          onChange={(event) =>
                            updateVariable(variable.id, { value: event.target.value })
                          }
                          placeholder="value"
                          aria-label={`Value for ${variable.key}`}
                          className="field field-bare field-mono min-w-0 flex-1 !text-[12px]"
                        />
                        {variable.secret && (
                          <IconButton
                            label={isRevealed ? "Hide value" : "Reveal value"}
                            size={24}
                            onClick={() =>
                              setReveal((prev) => ({
                                ...prev,
                                [variable.id]: !prev[variable.id],
                              }))
                            }
                          >
                            {isRevealed ? <EyeOff size={12} /> : <Eye size={12} />}
                          </IconButton>
                        )}
                      </div>
                      <input
                        value={variable.description ?? ""}
                        onChange={(event) =>
                          updateVariable(variable.id, { description: event.target.value })
                        }
                        placeholder="description (optional)"
                        aria-label={`Description for ${variable.key}`}
                        className="mt-0.5 w-full bg-transparent px-1 font-mono text-[10px] text-[var(--text-muted)] outline-none placeholder:text-[var(--text-faint)]"
                      />
                    </div>

                    <div className="min-w-0">
                      {used.length > 0 ? (
                        <span
                          className="inline-flex max-w-full items-center gap-1 rounded-[3px] border border-[var(--border-subtle)] px-1.5 py-[1px] font-mono text-[9.5px] text-[var(--text-muted)]"
                          data-tip={used.slice(0, 6).join("\n")}
                        >
                          <Braces size={8} />
                          <span className="truncate">{used.length} request(s)</span>
                        </span>
                      ) : (
                        <span className="font-mono text-[9.5px] text-[var(--text-faint)]">
                          unused
                        </span>
                      )}
                    </div>

                    <div className="flex justify-start md:justify-center">
                      <button
                        type="button"
                        role="switch"
                        aria-checked={variable.secret}
                        aria-label={`Toggle secret for ${variable.key}`}
                        onClick={() => updateVariable(variable.id, { secret: !variable.secret })}
                        className={cx(
                          "flex items-center gap-1 rounded-[3px] border px-1.5 py-[2px] font-mono text-[8.5px] uppercase tracking-[0.06em] transition-colors",
                          variable.secret
                            ? "border-[color-mix(in_srgb,var(--semantic-warning)_30%,transparent)] text-[var(--semantic-warning)]"
                            : "border-[var(--border-subtle)] text-[var(--text-faint)]"
                        )}
                      >
                        {variable.secret ? <ShieldAlert size={9} /> : <ShieldCheck size={9} />}
                        {variable.secret ? "secret" : "plain"}
                      </button>
                    </div>

                    <div className="flex items-center justify-end gap-0.5">
                      <IconButton
                        label="Duplicate variable"
                        size={24}
                        onClick={() => duplicateVariable(variable)}
                      >
                        <Copy size={11} />
                      </IconButton>
                      <IconButton
                        label="Remove variable"
                        size={24}
                        tone="danger"
                        onClick={() => setConfirmVariable(variable)}
                      >
                        <Trash2 size={11} />
                      </IconButton>
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {secretCount > 0 && (
            <div className="mt-4 flex items-start gap-2.5 rounded-[6px] border border-[color-mix(in_srgb,var(--semantic-warning)_26%,transparent)] bg-[color-mix(in_srgb,var(--semantic-warning)_6%,transparent)] px-3 py-2.5">
              <ShieldAlert size={14} className="mt-0.5 shrink-0 text-[var(--semantic-warning)]" />
              <p className="text-[11.5px] leading-relaxed text-[var(--text-secondary)]">
                Secret values are stored in this browser&apos;s localStorage. They are
                masked in the workspace and omitted from exports by default, but this
                is not encrypted storage — treat the host accordingly.
              </p>
            </div>
          )}
        </div>
      </div>

      <PromptDialog
        open={prompt === "create"}
        onClose={() => setPrompt(null)}
        title="New environment"
        description="Create an isolated set of variable bindings. The new environment becomes active immediately."
        label="Environment name"
        placeholder="e.g. Preview"
        confirmLabel="Create environment"
        onSubmit={(name) => {
          createEnvironment(name);
          setPrompt(null);
        }}
      />

      <ConfirmDialog
        open={confirmDelete}
        onClose={() => setConfirmDelete(false)}
        title="Delete environment?"
        description={`“${editing.name}” and its ${editing.variables.length} variable(s) will be removed. Requests that reference them will show unresolved tokens.`}
        confirmLabel="Delete environment"
        tone="danger"
        onConfirm={() => {
          deleteEnvironment(editing.id);
          const next = environments.find((environment) => environment.id !== editing.id);
          if (next) setEditingId(next.id);
        }}
      />

      <ConfirmDialog
        open={confirmVariable !== null}
        onClose={() => setConfirmVariable(null)}
        title="Remove variable?"
        description={`“{{${confirmVariable?.key || "unnamed"}}}” will be removed from ${editing.name}. Referencing requests will mark it unresolved.`}
        confirmLabel="Remove variable"
        tone="danger"
        onConfirm={() => {
          if (!confirmVariable) return;
          mutate((environment) => ({
            ...environment,
            variables: environment.variables.filter(
              (variable) => variable.id !== confirmVariable.id
            ),
          }));
          setConfirmVariable(null);
        }}
      />
    </div>
  );
}
