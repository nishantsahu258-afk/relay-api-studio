"use client";

import { useEffect, useMemo, useState } from "react";
import {
  Activity,
  ArrowUpRight,
  Check,
  Clipboard,
  Clock3,
  FlaskConical,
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
  MOCK_ENDPOINT_ID,
  MOCK_ENDPOINT_URL,
  SSE_ENDPOINT_URL,
} from "@/lib/constants";
import { useWorkspace } from "@/lib/workspace-store";
import { fetchMockRule, sendProxyRequest, updateMockRule } from "@/lib/api";
import { formatBytes, byteLength } from "@/lib/interpolation";
import { StatusBadge, SignalDot } from "@/components/ui/StatusBadge";
import { Segmented } from "@/components/ui/Segmented";
import { CodeViewer } from "@/components/ui/CodeViewer";
import { IconButton } from "@/components/ui/IconButton";
import { Spinner } from "@/components/ui/Spinner";
import { EmptyState } from "@/components/ui/EmptyState";
import { VariableEditor } from "@/components/ui/VariableEditor";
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

export function WebhookStudio() {
  const {
    webhookEvents,
    selectedEvent,
    selectEvent,
    clearEvents,
    simulateWebhook,
    sseStatus,
    notify,
  } = useWorkspace();

  const [view, setView] = useState<EventView>("payload");
  const [copied, setCopied] = useState<string>("");
  const [rule, setRule] = useState<MockRule>(DEFAULT_MOCK_RULE);
  const [ruleLoading, setRuleLoading] = useState(true);
  const [savingRule, setSavingRule] = useState(false);
  const [testing, setTesting] = useState(false);
  const [ruleDirty, setRuleDirty] = useState(false);
  const [lastTest, setLastTest] = useState<{ status: number; time: number } | null>(null);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const remote = await fetchMockRule(MOCK_ENDPOINT_ID);
        if (!cancelled) {
          setRule({ ...DEFAULT_MOCK_RULE, ...remote });
        }
      } catch {
        if (!cancelled) setRule(DEFAULT_MOCK_RULE);
      } finally {
        if (!cancelled) setRuleLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  const updateRule = (patch: Partial<MockRule>) => {
    setRule((prev) => ({ ...prev, ...patch }));
    setRuleDirty(true);
  };

  const saveRule = async () => {
    setSavingRule(true);
    try {
      const saved = await updateMockRule(MOCK_ENDPOINT_ID, {
        headerKey: rule.headerKey,
        headerValue: rule.headerValue,
        statusCode: Number(rule.statusCode) || 200,
        delayMs: Math.max(0, Number(rule.delayMs) || 0),
        responseBody: rule.responseBody,
      });
      setRule({ ...DEFAULT_MOCK_RULE, ...saved });
      setRuleDirty(false);
      notify("success", "Mock rule armed on the endpoint");
    } catch (error) {
      notify(
        "error",
        error instanceof Error
          ? `Rule not saved — ${error.message}`
          : "Rule not saved — is the API running on :5000?"
      );
    } finally {
      setSavingRule(false);
    }
  };

  const testRule = async () => {
    setTesting(true);
    try {
      const headers: Record<string, string> = {
        "Content-Type": "application/json",
        "x-webhook-source": "relay-console",
      };
      if (rule.headerKey && rule.headerValue) {
        headers[rule.headerKey] = rule.headerValue;
      }
      const result = await sendProxyRequest({
        method: "POST",
        url: MOCK_ENDPOINT_URL,
        headers,
        body: JSON.stringify({
          event: "rule.probe",
          endpoint: MOCK_ENDPOINT_ID,
          sent_at: new Date().toISOString(),
        }),
      });
      setLastTest({ status: result.status, time: result.time });
      notify(
        result.status === Number(rule.statusCode)
          ? "success"
          : "info",
        `Probe returned ${result.status} in ${result.time} ms`
      );
    } catch (error) {
      notify(
        "error",
        error instanceof Error ? error.message : "Probe could not reach the mock endpoint"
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
      JSON.parse(rule.responseBody);
      return true;
    } catch {
      return false;
    }
  }, [rule.responseBody]);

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
          <div className="mt-2.5 flex items-center gap-1.5 rounded-[4px] border border-[var(--border-subtle)] bg-[var(--bg-app)] px-2 py-1.5">
            <span className="shrink-0 font-mono text-[9px] uppercase tracking-[0.1em] text-[var(--text-faint)]">
              POST
            </span>
            <span className="min-w-0 flex-1 truncate font-mono text-[10px] text-[var(--text-secondary)]">
              {MOCK_ENDPOINT_URL}
            </span>
            <IconButton
              label={copied === "Endpoint" ? "Copied" : "Copy endpoint URL"}
              size={22}
              onClick={() => copy(MOCK_ENDPOINT_URL, "Endpoint")}
            >
              {copied === "Endpoint" ? <Check size={11} /> : <Clipboard size={11} />}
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
              description="Simulated and real requests to the mock endpoint appear here in arrival order."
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
            <span className="truncate">stream {SSE_ENDPOINT_URL.replace(API_BASE_URL, "")}</span>
          </div>
        </div>
      </div>

      <div className="flex min-h-0 flex-1 flex-col xl:overflow-hidden">
        <div className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-b border-[var(--border-subtle)] bg-[var(--bg-secondary)] px-3.5 py-2.5">
          {selectedEvent ? (
            <>
              <div className="flex min-w-0 items-center gap-2">
                <StatusBadge status={selectedEvent.status} size="sm" />
                <span className="method-mark" style={{ color: "var(--method-post)" }}>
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
                  {copied === "Payload" ? <Check size={12} /> : <Clipboard size={12} />}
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
                  code={view === "payload" ? payloadText : view === "headers" ? headerText : queryText}
                  language={view === "payload" || view === "query" ? "json" : "raw"}
                />
              </div>
            </div>
          )}
        </div>

        <div className="shrink-0 border-t border-[var(--border-default)] bg-[var(--bg-secondary)]">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border-subtle)] px-3.5 py-2">
            <div className="flex items-center gap-2">
              <ShieldAlert size={13} className="text-[var(--semantic-warning)]" />
              <span className="font-display text-[13px] font-semibold tracking-[-0.01em]">
                Fault injection rule
              </span>
              {ruleLoading ? (
                <Spinner size={10} className="text-[var(--text-muted)]" />
              ) : (
                <span
                  className={cx(
                    "h-[5px] w-[5px] rounded-full",
                    ruleDirty ? "bg-[var(--semantic-warning)]" : "bg-[var(--semantic-success)]"
                  )}
                  data-tip={ruleDirty ? "Unsaved rule" : "Rule synchronized"}
                />
              )}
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
                disabled={testing}
                className="flex items-center gap-1.5 rounded-[4px] border border-[var(--border-default)] px-2 py-1.5 text-[11px] text-[var(--text-secondary)] transition-colors hover:text-[var(--text-primary)] disabled:opacity-50"
              >
                {testing ? <Spinner size={10} /> : <ArrowUpRight size={10} />}
                Probe
              </button>
              <button
                type="button"
                onClick={saveRule}
                disabled={savingRule}
                className="flex items-center gap-1.5 rounded-[4px] bg-[var(--accent)] px-2.5 py-1.5 text-[11px] font-semibold text-[var(--accent-foreground)] transition-colors hover:bg-[var(--accent-hover)] disabled:opacity-60"
              >
                {savingRule ? <Spinner size={10} /> : <Send size={10} />}
                Arm rule
              </button>
            </div>
          </div>

          <div className="grid gap-2.5 px-3.5 py-2.5 md:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)] xl:max-h-[210px] xl:overflow-y-auto">
            <div className="space-y-2">
              <div className="grid grid-cols-2 gap-2">
                <label className="block">
                  <span className="eyebrow mb-1.5 block">Match header</span>
                  <input
                    value={rule.headerKey}
                    onChange={(event) => updateRule({ headerKey: event.target.value })}
                    placeholder="x-mock-mode"
                    className="field field-mono !py-1.5 !text-[11.5px]"
                  />
                </label>
                <label className="block">
                  <span className="eyebrow mb-1.5 block">Match value</span>
                  <input
                    value={rule.headerValue}
                    onChange={(event) => updateRule({ headerValue: event.target.value })}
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
                    value={rule.statusCode}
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
                    value={rule.delayMs}
                    min={0}
                    max={10000}
                    step={100}
                    onChange={(event) =>
                      updateRule({ delayMs: Number(event.target.value) })
                    }
                    className="field field-mono !py-1.5 !text-[11.5px]"
                  />
                </label>
              </div>
              <div className="flex items-center gap-2 pt-0.5">
                <Clock3 size={11} className="text-[var(--text-faint)]" />
                <span className="font-mono text-[9.5px] text-[var(--text-faint)]">
                  rule applies when the match header equals the match value
                </span>
              </div>
            </div>

            <div className="min-w-0">
              <div className="mb-1.5 flex items-center justify-between">
                <span className="eyebrow">Response body</span>
                <span
                  className={cx(
                    "font-mono text-[9px] uppercase tracking-[0.08em]",
                    bodyValid ? "text-[var(--semantic-success)]" : "text-[var(--semantic-error)]"
                  )}
                >
                  {bodyValid ? "valid json" : "invalid json"}
                </span>
              </div>
              <div className="h-[96px] overflow-hidden rounded-[5px] border border-[var(--border-subtle)] bg-[var(--bg-app)] focus-within:border-[var(--border-accent)]">
                <VariableEditor
                  value={rule.responseBody}
                  onChange={(responseBody) => updateRule({ responseBody })}
                  envVars={{}}
                  placeholder='{ "error": "Simulated" }'
                  ariaLabel="Mock response body"
                  singleLine={false}
                  code
                  minHeight={96}
                />
              </div>
            </div>
          </div>
        </div>
      </div>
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
        <span className="method-mark w-[30px]" style={{ color: "var(--method-post)" }}>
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
