"use client";

import { useEffect, useMemo, useState } from "react";
import {
  Activity,
  ArrowUpRight,
  Check,
  Clipboard,
  Clock3,
  FlaskConical,
  Plus,
  RadioTower,
  RefreshCw,
  Send,
  ShieldAlert,
  Trash2,
  Wifi,
  WifiOff,
} from "lucide-react";
import { MockRule, WebhookEvent } from "@/types/relay";
import {
  API_BASE_URL,
  DEFAULT_MOCK_RULE,
  SSE_ENDPOINT_URL,
} from "@/lib/constants";
import { useWorkspace } from "@/lib/workspace-store";
import { sendProxyRequest } from "@/lib/api";
import { formatBytes, byteLength } from "@/lib/interpolation";
import { StatusBadge, SignalDot } from "@/components/ui/StatusBadge";
import { Segmented } from "@/components/ui/Segmented";
import { CodeViewer } from "@/components/ui/CodeViewer";
import { IconButton } from "@/components/ui/IconButton";
import { Spinner } from "@/components/ui/Spinner";
import { EmptyState } from "@/components/ui/EmptyState";
import { VariableEditor } from "@/components/ui/VariableEditor";
import { CustomSelect } from "@/components/ui/CustomSelect";
import { PromptDialog, ConfirmDialog } from "@/components/ui/Dialogs";
import { cx } from "@/lib/cx";

type EventView = "payload" | "headers" | "query";

function pretty(value: unknown): string {
  if (value === undefined || value === null) return "";
  if (typeof value === "string") return value;
  try {
    return JSON.stringify(value, null, 2);
  } catch {
    return String(value);
  }
}

function blankRule(index: number): MockRule & { id: string } {
  return {
    id: `rule-${Date.now().toString(36)}-${index}-${Math.random()
      .toString(36)
      .slice(2, 5)}`,
    headerKey: "x-mock-mode",
    headerValue: "",
    statusCode: 200,
    delayMs: 0,
    responseBody: JSON.stringify({ ok: true }, null, 2),
    enabled: true,
  };
}

function cloneRules(rules: MockRule[]): MockRule[] {
  const source = rules.length > 0 ? rules : [{ ...DEFAULT_MOCK_RULE }];
  return source.map((rule, index) => ({
    ...rule,
    id: rule.id ?? `rule-${index}`,
    enabled: rule.enabled !== false,
  }));
}

export function WebhookStudio() {
  const {
    webhookEvents,
    selectedEvent,
    selectEvent,
    clearEvents,
    simulateWebhook,
    sseStatus,
    notify,
    endpoints,
    activeEndpoint,
    activeEndpointId,
    selectEndpoint,
    createEndpoint,
    saveEndpointRules,
    deleteEndpoint,
    session,
  } = useWorkspace();

  const [view, setView] = useState<EventView>("payload");
  const [copied, setCopied] = useState<string>("");
  const [rules, setRules] = useState<MockRule[]>([{ ...DEFAULT_MOCK_RULE }]);
  const [selectedRuleId, setSelectedRuleId] = useState<string>(
    DEFAULT_MOCK_RULE.id ?? "rule-default"
  );
  const [savingRules, setSavingRules] = useState(false);
  const [testing, setTesting] = useState(false);
  const [rulesDirty, setRulesDirty] = useState(false);
  const [lastTest, setLastTest] = useState<{ status: number; time: number } | null>(
    null
  );
  const [endpointPrompt, setEndpointPrompt] = useState(false);
  const [deletePrompt, setDeletePrompt] = useState(false);

  const endpointUrl = `${API_BASE_URL}/api/mock/${activeEndpointId}`;
  const streamPath = `/api/stream/${activeEndpointId}`;

  // Keep the editor in sync whenever the operator switches endpoint or the
  // server copy is refreshed.
  useEffect(() => {
    const next = cloneRules(activeEndpoint?.rules ?? []);
    setRules(next);
    // Keep the operator on the same rule across a save; only jump to the first
    // rule when the previous selection no longer exists (e.g. endpoint switch).
    setSelectedRuleId((previous) =>
      next.some((rule) => rule.id === previous)
        ? previous
        : next[0]?.id ?? blankRule(0).id
    );
    setRulesDirty(false);
    setLastTest(null);
  }, [activeEndpointId, activeEndpoint?.rules]);

  const selectedRule =
    rules.find((rule) => rule.id === selectedRuleId) ?? rules[0];

  const updateRule = (patch: Partial<MockRule>) => {
    if (!selectedRule) return;
    setRules((prev) =>
      prev.map((rule) =>
        rule.id === selectedRule.id ? { ...rule, ...patch } : rule
      )
    );
    setRulesDirty(true);
  };

  const addRule = () => {
    const next = blankRule(rules.length);
    setRules((prev) => [...prev, next]);
    setSelectedRuleId(next.id as string);
    setRulesDirty(true);
  };

  const removeRule = (id: string) => {
    setRules((prev) => {
      const next = prev.filter((rule) => rule.id !== id);
      if (next.length === 0) {
        const fallback = blankRule(0);
        setSelectedRuleId(fallback.id as string);
        return [fallback];
      }
      if (id === selectedRuleId) setSelectedRuleId(next[0].id as string);
      return next;
    });
    setRulesDirty(true);
  };

  const saveRules = async () => {
    setSavingRules(true);
    try {
      await saveEndpointRules(activeEndpointId, rules);
      setRulesDirty(false);
    } catch (error) {
      notify(
        "error",
        error instanceof Error
          ? `Rules not saved — ${error.message}`
          : "Rules not saved — is the API running on :5000?"
      );
    } finally {
      setSavingRules(false);
    }
  };

  const testRule = async () => {
    if (!selectedRule) return;
    setTesting(true);
    try {
      const headers: Record<string, string> = {
        "Content-Type": "application/json",
        "x-webhook-source": "relay-console",
      };
      if (selectedRule.headerKey && selectedRule.headerValue) {
        headers[selectedRule.headerKey] = selectedRule.headerValue;
      }
      const result = await sendProxyRequest({
        method: "POST",
        url: endpointUrl,
        headers,
        body: JSON.stringify({
          event: "rule.probe",
          endpoint: activeEndpointId,
          sent_at: new Date().toISOString(),
        }),
      });
      setLastTest({ status: result.status, time: result.time });
      notify(
        result.status === Number(selectedRule.statusCode) ? "success" : "info",
        `Probe returned ${result.status} in ${result.time} ms`
      );
    } catch (error) {
      notify(
        "error",
        error instanceof Error
          ? error.message
          : "Probe could not reach the mock endpoint"
      );
    } finally {
      setTesting(false);
    }
  };

  const copy = async (value: string, label: string) => {
    try {
      await navigator.clipboard.writeText(value);
      setCopied(label);
      setTimeout(() => setCopied(""), 1500);
      notify("info", `${label} copied`);
    } catch {
      notify("error", "Clipboard access was blocked");
    }
  };

  const payloadText = useMemo(
    () => (selectedEvent ? pretty(selectedEvent.body) : ""),
    [selectedEvent]
  );
  const headerText = useMemo(() => {
    if (!selectedEvent) return "";
    return Object.entries(selectedEvent.headers ?? {})
      .map(([key, value]) => `${key}: ${value}`)
      .join("\n");
  }, [selectedEvent]);
  const queryText = useMemo(() => {
    if (!selectedEvent) return "";
    return pretty(selectedEvent.query ?? {});
  }, [selectedEvent]);

  const bodyValid = useMemo(() => {
    try {
      JSON.parse(selectedRule?.responseBody ?? "");
      return true;
    } catch {
      return false;
    }
  }, [selectedRule?.responseBody]);

  return (
    <div className="flex h-full min-h-0 flex-col overflow-y-auto xl:flex-row xl:overflow-hidden">
      <div className="flex w-full shrink-0 flex-col border-b border-[var(--border-subtle)] xl:h-full xl:w-[360px] xl:border-b-0 xl:border-r">
        <div className="shrink-0 border-b border-[var(--border-subtle)] bg-[var(--bg-secondary)] px-3.5 py-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <RadioTower size={14} className="text-[var(--accent-ink)]" />
              <span className="font-display text-[14px] font-bold tracking-[-0.025em]">
                Live ingress
              </span>
            </div>
            <SignalDot status={sseStatus} label />
          </div>

          <div className="mt-2.5 flex items-center gap-1.5">
            <div className="flex min-w-0 flex-1 items-center rounded-[4px] border border-[var(--border-subtle)] bg-[var(--bg-app)] px-[7px]">
              <CustomSelect
                value={activeEndpointId}
                onChange={selectEndpoint}
                ariaLabel="Active mock endpoint"
                width={252}
                options={endpoints.map((endpoint) => ({
                  value: endpoint.endpointId,
                  label: endpoint.name,
                  description: `${endpoint.endpointId} · ${endpoint.rules.length} rule(s)`,
                  badge:
                    endpoint.endpointId === activeEndpointId
                      ? "active"
                      : undefined,
                }))}
                triggerClassName="h-[30px] font-mono !text-[10px] text-[var(--text-primary)]"
                dense
              />
            </div>
            <IconButton
              label="New mock endpoint"
              size={26}
              onClick={() => setEndpointPrompt(true)}
            >
              <Plus size={13} />
            </IconButton>
            <IconButton
              label="Delete mock endpoint"
              size={26}
              onClick={() => setDeletePrompt(true)}
              disabled={endpoints.length <= 1}
            >
              <Trash2 size={12} />
            </IconButton>
          </div>

          <div className="mt-2 flex items-center gap-1.5 rounded-[4px] border border-[var(--border-subtle)] bg-[var(--bg-app)] px-2 py-1.5">
            <span className="shrink-0 font-mono text-[9px] uppercase tracking-[0.1em] text-[var(--text-faint)]">
              POST
            </span>
            <span className="min-w-0 flex-1 truncate font-mono text-[10px] text-[var(--text-secondary)]">
              {endpointUrl}
            </span>
            <IconButton
              label={copied === "Endpoint" ? "Copied" : "Copy endpoint URL"}
              size={22}
              onClick={() => copy(endpointUrl, "Endpoint")}
            >
              {copied === "Endpoint" ? (
                <Check size={11} />
              ) : (
                <Clipboard size={11} />
              )}
            </IconButton>
          </div>
          <div className="mt-2 flex items-center gap-1.5">
            <button
              type="button"
              onClick={simulateWebhook}
              className="flex flex-1 items-center justify-center gap-1.5 rounded-[4px] bg-[var(--accent)] px-2 py-1.5 text-[11px] font-semibold text-[var(--accent-foreground)] transition-colors hover:bg-[var(--accent-hover)]"
            >
              <FlaskConical size={11} />
              Simulate event
            </button>
            <button
              type="button"
              onClick={clearEvents}
              disabled={webhookEvents.length === 0}
              className="flex items-center justify-center gap-1.5 rounded-[4px] border border-[var(--border-default)] px-2 py-1.5 text-[11px] text-[var(--text-secondary)] transition-colors hover:text-[var(--text-primary)] disabled:opacity-40"
            >
              <Trash2 size={11} />
              Clear
            </button>
          </div>
        </div>

        <div className="flex items-center justify-between border-b border-[var(--border-subtle)] px-3.5 py-1.5">
          <span className="font-mono text-[9px] uppercase tracking-[0.12em] text-[var(--text-faint)]">
            captured requests
          </span>
          <span className="font-mono text-[9.5px] text-[var(--text-muted)]">
            {webhookEvents.length}
          </span>
        </div>

        <div className="min-h-[180px] flex-1 overflow-y-auto xl:min-h-0">
          {webhookEvents.length === 0 ? (
            <EmptyState
              compact
              icon={<WifiOff size={17} />}
              title="Listening for ingress"
              description="Simulated and real requests to this mock endpoint appear here in arrival order."
            />
          ) : (
            <div className="divide-y divide-[var(--border-subtle)]">
              {webhookEvents.map((event) => (
                <EventRow
                  key={event.id}
                  event={event}
                  active={selectedEvent?.id === event.id}
                  onClick={() => selectEvent(event.id)}
                />
              ))}
            </div>
          )}
        </div>

        <div className="hidden shrink-0 border-t border-[var(--border-subtle)] px-3.5 py-2 xl:block">
          <div className="flex items-center gap-1.5 font-mono text-[9px] uppercase tracking-[0.1em] text-[var(--text-faint)]">
            <Wifi size={10} />
            <span className="truncate">
              stream {streamPath} · {SSE_ENDPOINT_URL.replace(API_BASE_URL, "")}
            </span>
          </div>
        </div>
      </div>

      <div className="flex min-h-0 flex-1 flex-col xl:overflow-hidden">
        <div className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-b border-[var(--border-subtle)] bg-[var(--bg-secondary)] px-3.5 py-2.5">
          {selectedEvent ? (
            <>
              <div className="flex min-w-0 items-center gap-2">
                <StatusBadge status={selectedEvent.status} size="sm" />
                <span
                  className="method-mark"
                  style={{ color: "var(--method-post)" }}
                >
                  {selectedEvent.method}
                </span>
                <span className="truncate font-mono text-[10.5px] text-[var(--text-muted)]">
                  {selectedEvent.ip}
                </span>
                <span className="hidden font-mono text-[10px] text-[var(--text-faint)] sm:inline">
                  {selectedEvent.timestamp} · {selectedEvent.latencyMs} ms
                </span>
              </div>
              <div className="flex items-center gap-1">
                <IconButton
                  label={copied === "Payload" ? "Copied" : "Copy payload"}
                  size={26}
                  onClick={() => copy(payloadText, "Payload")}
                >
                  {copied === "Payload" ? (
                    <Check size={12} />
                  ) : (
                    <Clipboard size={12} />
                  )}
                </IconButton>
                <IconButton
                  label="Replay event"
                  size={26}
                  onClick={() => simulateWebhook()}
                >
                  <RefreshCw size={12} />
                </IconButton>
              </div>
            </>
          ) : (
            <span className="font-mono text-[10.5px] text-[var(--text-faint)]">
              no event selected
            </span>
          )}
        </div>

        <div className="min-h-[220px] flex-1 overflow-y-auto xl:min-h-0">
          {!selectedEvent ? (
            <EmptyState
              icon={<Activity size={19} />}
              title="Select a captured request"
              description="Inspect headers, query, and JSON payloads exactly as the ingress received them."
            />
          ) : (
            <div className="flex h-full min-h-0 flex-col">
              <div className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-b border-[var(--border-subtle)] px-3.5 py-1.5">
                <Segmented
                  value={view}
                  onChange={setView}
                  size="xs"
                  ariaLabel="Event detail view"
                  options={[
                    { value: "payload" as EventView, label: "Payload" },
                    {
                      value: "headers" as EventView,
                      label: "Headers",
                      count: Object.keys(selectedEvent.headers ?? {}).length,
                    },
                    {
                      value: "query" as EventView,
                      label: "Query",
                      count: Object.keys(selectedEvent.query ?? {}).length,
                    },
                  ]}
                />
                <span className="font-mono text-[9.5px] text-[var(--text-faint)]">
                  {selectedEvent.id}
                </span>
              </div>
              <div className="min-h-0 flex-1 overflow-auto">
                <CodeViewer
                  code={
                    view === "payload"
                      ? payloadText
                      : view === "headers"
                      ? headerText
                      : queryText
                  }
                  language={view === "payload" || view === "query" ? "json" : "raw"}
                />
              </div>
            </div>
          )}
        </div>

        <div className="shrink-0 border-t border-[var(--border-default)] bg-[var(--bg-secondary)]">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border-subtle)] px-3.5 py-2">
            <div className="flex min-w-0 items-center gap-2">
              <ShieldAlert size={13} className="text-[var(--semantic-warning)]" />
              <span className="font-display text-[13px] font-semibold tracking-[-0.01em]">
                Fault rules
              </span>
              <span className="rounded-[3px] border border-[var(--border-subtle)] px-1 font-mono text-[9px] text-[var(--text-muted)]">
                {rules.length}
              </span>
              <span
                className={cx(
                  "h-[5px] w-[5px] rounded-full",
                  rulesDirty
                    ? "bg-[var(--semantic-warning)]"
                    : "bg-[var(--semantic-success)]"
                )}
                data-tip={rulesDirty ? "Unsaved rules" : "Rules synchronized"}
              />
              <button
                type="button"
                onClick={addRule}
                className="ml-1 flex items-center gap-1 rounded-[3px] border border-[var(--border-default)] px-1.5 py-[2px] font-mono text-[9px] uppercase tracking-[0.06em] text-[var(--text-muted)] transition-colors hover:text-[var(--text-primary)]"
              >
                <Plus size={9} /> rule
              </button>
            </div>
            <div className="flex items-center gap-1.5">
              {lastTest && (
                <span className="flex items-center gap-1 rounded-[3px] border border-[var(--border-subtle)] px-1.5 py-[1px] font-mono text-[9.5px] text-[var(--text-muted)]">
                  probe {lastTest.status} · {lastTest.time}ms
                </span>
              )}
              <button
                type="button"
                onClick={testRule}
                disabled={testing || !selectedRule}
                className="flex items-center gap-1.5 rounded-[4px] border border-[var(--border-default)] px-2 py-1.5 text-[11px] text-[var(--text-secondary)] transition-colors hover:text-[var(--text-primary)] disabled:opacity-50"
              >
                {testing ? <Spinner size={10} /> : <ArrowUpRight size={10} />}
                Probe
              </button>
              <button
                type="button"
                onClick={saveRules}
                disabled={savingRules}
                className="flex items-center gap-1.5 rounded-[4px] bg-[var(--accent)] px-2.5 py-1.5 text-[11px] font-semibold text-[var(--accent-foreground)] transition-colors hover:bg-[var(--accent-hover)] disabled:opacity-60"
              >
                {savingRules ? <Spinner size={10} /> : <Send size={10} />}
                Arm rules
              </button>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-1 border-b border-[var(--border-subtle)] px-3.5 py-1.5">
            {rules.map((rule, index) => (
              <button
                key={rule.id}
                type="button"
                onClick={() => setSelectedRuleId(rule.id as string)}
                className={cx(
                  "flex items-center gap-1.5 rounded-[3px] border px-2 py-[3px] font-mono text-[9.5px] transition-colors",
                  rule.id === selectedRuleId
                    ? "border-[var(--border-accent)] bg-[var(--bg-active)] text-[var(--text-primary)]"
                    : "border-[var(--border-subtle)] text-[var(--text-muted)] hover:text-[var(--text-primary)]"
                )}
              >
                <span
                  className={cx(
                    "h-1.5 w-1.5 rounded-full",
                    rule.enabled !== false
                      ? "bg-[var(--semantic-success)]"
                      : "bg-[var(--text-faint)]"
                  )}
                />
                rule {index + 1}
                <span className="text-[var(--text-faint)]">
                  {rule.statusCode}
                </span>
              </button>
            ))}
            {selectedRule && (
              <button
                type="button"
                onClick={() => removeRule(selectedRule.id as string)}
                className="ml-auto flex items-center gap-1 rounded-[3px] px-1.5 py-[3px] text-[9.5px] text-[var(--text-faint)] transition-colors hover:text-[var(--semantic-error)]"
              >
                <Trash2 size={9} /> remove
              </button>
            )}
          </div>

          <div className="grid gap-2.5 px-3.5 py-2.5 md:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)] xl:max-h-[210px] xl:overflow-y-auto">
            <div className="space-y-2">
              <div className="grid grid-cols-2 gap-2">
                <label className="block">
                  <span className="eyebrow mb-1.5 block">Match header</span>
                  <input
                    value={selectedRule?.headerKey ?? ""}
                    onChange={(event) =>
                      updateRule({ headerKey: event.target.value })
                    }
                    placeholder="x-mock-mode"
                    className="field field-mono !py-1.5 !text-[11.5px]"
                  />
                </label>
                <label className="block">
                  <span className="eyebrow mb-1.5 block">Match value</span>
                  <input
                    value={selectedRule?.headerValue ?? ""}
                    onChange={(event) =>
                      updateRule({ headerValue: event.target.value })
                    }
                    placeholder="rate-limit"
                    className="field field-mono !py-1.5 !text-[11.5px]"
                  />
                </label>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <label className="block">
                  <span className="eyebrow mb-1.5 block">Status</span>
                  <input
                    type="number"
                    value={selectedRule?.statusCode ?? 200}
                    min={100}
                    max={599}
                    onChange={(event) =>
                      updateRule({ statusCode: Number(event.target.value) })
                    }
                    className="field field-mono !py-1.5 !text-[11.5px]"
                  />
                </label>
                <label className="block">
                  <span className="eyebrow mb-1.5 block">Delay (ms)</span>
                  <input
                    type="number"
                    value={selectedRule?.delayMs ?? 0}
                    min={0}
                    max={30000}
                    step={100}
                    onChange={(event) =>
                      updateRule({ delayMs: Number(event.target.value) })
                    }
                    className="field field-mono !py-1.5 !text-[11.5px]"
                  />
                </label>
              </div>
              <label className="flex items-center gap-2 pt-0.5 text-[11px] text-[var(--text-muted)]">
                <input
                  type="checkbox"
                  checked={selectedRule?.enabled !== false}
                  onChange={(event) =>
                    updateRule({ enabled: event.target.checked })
                  }
                  className="accent-[var(--accent)]"
                />
                Rule enabled
              </label>
              <div className="flex items-center gap-2">
                <Clock3 size={11} className="text-[var(--text-faint)]" />
                <span className="font-mono text-[9.5px] text-[var(--text-faint)]">
                  first matching enabled rule wins · empty header = fallback
                </span>
              </div>
            </div>

            <div className="min-w-0">
              <div className="mb-1.5 flex items-center justify-between">
                <span className="eyebrow">Response body</span>
                <span
                  className={cx(
                    "font-mono text-[9px] uppercase tracking-[0.08em]",
                    bodyValid
                      ? "text-[var(--semantic-success)]"
                      : "text-[var(--semantic-error)]"
                  )}
                >
                  {bodyValid ? "valid json" : "invalid json"}
                </span>
              </div>
              <div className="h-[96px] overflow-hidden rounded-[5px] border border-[var(--border-subtle)] bg-[var(--bg-app)] focus-within:border-[var(--border-accent)]">
                <VariableEditor
                  value={selectedRule?.responseBody ?? ""}
                  onChange={(responseBody) => updateRule({ responseBody })}
                  envVars={{}}
                  placeholder='{ "error": "Simulated" }'
                  ariaLabel="Mock response body"
                  singleLine={false}
                  code
                  minHeight={96}
                />
              </div>
              <p className="mt-1.5 text-[9.5px] leading-relaxed text-[var(--text-faint)]">
                {session?.mode === "local"
                  ? "Local demo session — rules stay in this browser."
                  : `Persists to ${activeEndpoint?.name ?? "the endpoint"} (${activeEndpointId}).`}
              </p>
            </div>
          </div>
        </div>
      </div>

      <PromptDialog
        open={endpointPrompt}
        onClose={() => setEndpointPrompt(false)}
        title="New mock endpoint"
        description="Each endpoint gets its own public URL, rule set, and live stream."
        label="Endpoint name"
        placeholder="e.g. Checkout ingress"
        confirmLabel="Generate endpoint"
        onSubmit={(name) => {
          void createEndpoint(name);
        }}
      />

      <ConfirmDialog
        open={deletePrompt}
        onClose={() => setDeletePrompt(false)}
        title="Delete mock endpoint?"
        description={`“${activeEndpoint?.name ?? activeEndpointId}” and its rules will be removed. The URL stops responding immediately.`}
        confirmLabel="Delete endpoint"
        tone="danger"
        onConfirm={() => {
          void deleteEndpoint(activeEndpointId);
        }}
      />
    </div>
  );
}

function EventRow({
  event,
  active,
  onClick,
}: {
  event: WebhookEvent;
  active: boolean;
  onClick: () => void;
}) {
  const source =
    (event.headers?.["x-webhook-source"] as string | undefined) ??
    (event.headers?.["user-agent"] as string | undefined) ??
    "unknown source";
  return (
    <button
      type="button"
      onClick={onClick}
      className={cx(
        "block w-full px-3.5 py-2.5 text-left transition-colors",
        active ? "bg-[var(--bg-active)]" : "hover:bg-[var(--bg-hover)]"
      )}
    >
      <div className="flex items-center gap-2">
        <StatusBadge status={event.status} size="xs" showText={false} />
        <span
          className="method-mark w-[30px]"
          style={{ color: "var(--method-post)" }}
        >
          {event.method}
        </span>
        <span className="min-w-0 flex-1 truncate font-mono text-[10.5px] text-[var(--text-secondary)]">
          {source}
        </span>
        <span className="font-mono text-[9.5px] text-[var(--text-faint)]">
          {event.timestamp}
        </span>
      </div>
      <div className="mt-1.5 flex items-center gap-2 pl-[46px]">
        <span className="truncate font-mono text-[9.5px] text-[var(--text-faint)]">
          {event.ip}
        </span>
        <span className="h-2.5 w-px bg-[var(--border-subtle)]" />
        <span className="font-mono text-[9.5px] text-[var(--text-muted)]">
          {event.latencyMs} ms
        </span>
        <span className="h-2.5 w-px bg-[var(--border-subtle)]" />
        <span className="font-mono text-[9.5px] text-[var(--text-faint)]">
          {formatBytes(byteLength(pretty(event.body)))}
        </span>
      </div>
    </button>
  );
}
