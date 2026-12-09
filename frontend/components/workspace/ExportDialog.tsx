"use client";

import { useEffect, useMemo, useState } from "react";
import {
  AlertTriangle,
  Check,
  Clipboard,
  Download,
  FileJson2,
  Package,
  ShieldAlert,
  ShieldCheck,
} from "lucide-react";
import { useWorkspace } from "@/lib/workspace-store";
import { buildCollectionExport, ExportFormat, downloadTextFile } from "@/lib/export";
import { formatBytes } from "@/lib/interpolation";
import { Modal } from "@/components/ui/Modal";
import { Button } from "@/components/ui/Button";
import { Segmented } from "@/components/ui/Segmented";
import { Switch } from "@/components/ui/Switch";
import { Check as CheckBox } from "@/components/ui/Check";
import { cx } from "@/lib/cx";

export function ExportDialog() {
  const { exportTarget, closeExport, activeEnv, notify } = useWorkspace();
  const [format, setFormat] = useState<ExportFormat>("postman");
  const [includeEnvironment, setIncludeEnvironment] = useState(true);
  const [resolveReferences, setResolveReferences] = useState(false);
  const [redactSecrets, setRedactSecrets] = useState(true);
  const [consent, setConsent] = useState(false);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!exportTarget) return;
    setFormat("postman");
    setIncludeEnvironment(true);
    setResolveReferences(false);
    setRedactSecrets(true);
    setConsent(false);
    setCopied(false);
  }, [exportTarget?.id]);

  const secretCount =
    activeEnv?.variables.filter(
      (variable) => variable.secret && variable.enabled && variable.value
    ).length ?? 0;

  const result = useMemo(() => {
    if (!exportTarget) return null;
    return buildCollectionExport(exportTarget, {
      format,
      includeEnvironment,
      resolveReferences,
      redactSecrets,
      environment: includeEnvironment ? activeEnv : undefined,
    });
  }, [exportTarget, format, includeEnvironment, resolveReferences, redactSecrets, activeEnv]);

  const needsConsent =
    includeEnvironment && !redactSecrets && secretCount > 0;
  const canDownload = Boolean(result) && (!needsConsent || consent);

  const download = () => {
    if (!result || !canDownload) return;
    downloadTextFile(result.filename, result.content, result.mime);
    notify("success", `Exported ${result.filename}`);
    closeExport();
  };

  const copy = async () => {
    if (!result) return;
    try {
      await navigator.clipboard.writeText(result.content);
      setCopied(true);
      notify("success", "Collection JSON copied");
      setTimeout(() => setCopied(false), 1800);
    } catch {
      notify("error", "Clipboard access was blocked");
    }
  };

  return (
    <Modal
      open={Boolean(exportTarget)}
      onClose={closeExport}
      eyebrow="Collection transfer"
      title={exportTarget ? `Export “${exportTarget.name}”` : "Export collection"}
      description="Assemble a portable collection document. The preview is the exact payload written to disk."
      width={680}
      footer={
        <>
          <Button variant="ghost" onClick={copy} disabled={!result} icon={copied ? <Check size={13} /> : <Clipboard size={13} />}>
            {copied ? "Copied" : "Copy JSON"}
          </Button>
          <Button variant="secondary" onClick={closeExport}>
            Cancel
          </Button>
          <Button
            variant="primary"
            onClick={download}
            disabled={!canDownload}
            icon={<Download size={13} />}
          >
            Download {result ? formatBytes(result.stats.bytes) : ""}
          </Button>
        </>
      }
    >
      {exportTarget && result && (
        <div className="space-y-4 p-5">
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => setFormat("postman")}
              className={cx(
                "rounded-[6px] border p-3 text-left transition-colors",
                format === "postman"
                  ? "border-[var(--border-accent)] bg-[var(--bg-active)]"
                  : "border-[var(--border-default)] hover:border-[var(--border-strong)]"
              )}
            >
              <div className="flex items-center justify-between">
                <span className="flex items-center gap-2 text-[12.5px] font-semibold text-[var(--text-primary)]">
                  <Package size={13} className="text-[var(--accent-ink)]" />
                  Postman v2.1
                </span>
                {format === "postman" && <Check size={12} style={{ color: "var(--accent)" }} />}
              </div>
              <p className="mt-1.5 text-[10.5px] leading-relaxed text-[var(--text-muted)]">
                Standard collection schema. Opens in Postman, Insomnia and most
                compatible clients.
              </p>
            </button>
            <button
              type="button"
              onClick={() => setFormat("relay")}
              className={cx(
                "rounded-[6px] border p-3 text-left transition-colors",
                format === "relay"
                  ? "border-[var(--border-accent)] bg-[var(--bg-active)]"
                  : "border-[var(--border-default)] hover:border-[var(--border-strong)]"
              )}
            >
              <div className="flex items-center justify-between">
                <span className="flex items-center gap-2 text-[12.5px] font-semibold text-[var(--text-primary)]">
                  <FileJson2 size={13} className="text-[var(--accent-ink)]" />
                  Relay native
                </span>
                {format === "relay" && <Check size={12} style={{ color: "var(--accent)" }} />}
              </div>
              <p className="mt-1.5 text-[10.5px] leading-relaxed text-[var(--text-muted)]">
                Lossless schema preserving auth, body types and tokenized
                templates for re-import.
              </p>
            </button>
          </div>

          <div className="rounded-[6px] border border-[var(--border-subtle)] bg-[var(--bg-app)]">
            <div className="space-y-3 p-3.5">
              <div className="flex items-center justify-between gap-4">
                <div>
                  <div className="text-[12px] font-medium text-[var(--text-primary)]">
                    Include active environment
                  </div>
                  <div className="mt-0.5 text-[10.5px] text-[var(--text-muted)]">
                    {activeEnv
                      ? `Bundle ${activeEnv.variables.length} variables from “${activeEnv.name}”.`
                      : "No environment is active."}
                  </div>
                </div>
                <Switch
                  checked={includeEnvironment}
                  onChange={setIncludeEnvironment}
                  label={undefined}
                  size="sm"
                />
              </div>
              <div className="h-px bg-[var(--border-subtle)]" />
              <div className="flex items-center justify-between gap-4">
                <div>
                  <div className="text-[12px] font-medium text-[var(--text-primary)]">
                    Resolve template references
                  </div>
                  <div className="mt-0.5 text-[10.5px] text-[var(--text-muted)]">
                    Replace {"{{tokens}}"} with values. Otherwise tokens stay intact.
                  </div>
                </div>
                <Switch
                  checked={resolveReferences}
                  onChange={setResolveReferences}
                  label={undefined}
                  size="sm"
                />
              </div>
              <div className="h-px bg-[var(--border-subtle)]" />
              <div className="flex items-center justify-between gap-4">
                <div>
                  <div className="flex items-center gap-1.5 text-[12px] font-medium text-[var(--text-primary)]">
                    Redact secret values
                    {secretCount > 0 && (
                      <span className="rounded-[3px] border border-[color-mix(in_srgb,var(--semantic-warning)_30%,transparent)] px-1 py-[1px] font-mono text-[8.5px] uppercase tracking-[0.06em] text-[var(--semantic-warning)]">
                        {secretCount} secret
                      </span>
                    )}
                  </div>
                  <div className="mt-0.5 text-[10.5px] text-[var(--text-muted)]">
                    Omit secret variables and sensitive auth headers from the file.
                  </div>
                </div>
                <Switch
                  checked={redactSecrets}
                  onChange={setRedactSecrets}
                  label={undefined}
                  size="sm"
                />
              </div>

              {needsConsent && (
                <div className="flex items-start gap-2.5 rounded-[5px] border border-[color-mix(in_srgb,var(--semantic-error)_26%,transparent)] bg-[color-mix(in_srgb,var(--semantic-error)_7%,transparent)] p-2.5">
                  <ShieldAlert size={13} className="mt-0.5 shrink-0 text-[var(--semantic-error)]" />
                  <div>
                    <p className="text-[11px] leading-relaxed text-[var(--text-secondary)]">
                      Redaction is disabled. Secret values will be written in
                      plain text inside the exported file.
                    </p>
                    <div className="mt-2">
                      <CheckBox
                        checked={consent}
                        onChange={setConsent}
                        label="I understand and want plain-text secrets"
                      />
                    </div>
                  </div>
                </div>
              )}

              {!needsConsent && redactSecrets && secretCount > 0 && (
                <div className="flex items-start gap-2.5 rounded-[5px] border border-[color-mix(in_srgb,var(--semantic-success)_24%,transparent)] bg-[color-mix(in_srgb,var(--semantic-success)_6%,transparent)] p-2.5">
                  <ShieldCheck size={13} className="mt-0.5 shrink-0 text-[var(--semantic-success)]" />
                  <p className="text-[11px] leading-relaxed text-[var(--text-secondary)]">
                    {secretCount} secret value{secretCount === 1 ? "" : "s"} will be
                    replaced with placeholders in the export.
                  </p>
                </div>
              )}
            </div>

            {result.warnings.length > 0 && (
              <div className="space-y-1.5 border-t border-[var(--border-subtle)] px-3.5 py-2.5">
                {result.warnings.map((warning) => (
                  <div
                    key={warning}
                    className="flex items-start gap-2 text-[10.5px] leading-relaxed text-[var(--text-muted)]"
                  >
                    <AlertTriangle
                      size={10}
                      className="mt-[3px] shrink-0 text-[var(--semantic-warning)]"
                    />
                    {warning}
                  </div>
                ))}
              </div>
            )}
          </div>

          <div>
            <div className="mb-1.5 flex items-center justify-between">
              <span className="eyebrow">Manifest</span>
              <span className="truncate font-mono text-[9.5px] text-[var(--text-faint)]">
                {result.filename}
              </span>
            </div>
            <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-4">
              {[
                { label: "requests", value: result.stats.requests },
                { label: "headers", value: result.stats.headers },
                { label: "variables", value: result.stats.variables },
                { label: "size", value: formatBytes(result.stats.bytes) },
              ].map((stat) => (
                <div
                  key={stat.label}
                  className="rounded-[4px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2 py-1.5"
                >
                  <div className="font-mono text-[8.5px] uppercase tracking-[0.1em] text-[var(--text-faint)]">
                    {stat.label}
                  </div>
                  <div className="font-display text-[13px] font-semibold text-[var(--text-primary)]">
                    {stat.value}
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div>
            <div className="mb-1.5 flex items-center justify-between">
              <span className="eyebrow">Payload preview</span>
              <span className="font-mono text-[9px] uppercase tracking-[0.08em] text-[var(--text-faint)]">
                {format === "postman" ? "collection v2.1.0" : "relay.collection.v1"}
              </span>
            </div>
            <pre className="max-h-[180px] overflow-auto rounded-[5px] border border-[var(--border-subtle)] bg-[var(--bg-app)] p-3 font-mono text-[10.5px] leading-[1.6] text-[var(--text-secondary)]">
              {result.content.slice(0, 2600)}
              {result.content.length > 2600 ? "\n…" : ""}
            </pre>
          </div>
        </div>
      )}
    </Modal>
  );
}
