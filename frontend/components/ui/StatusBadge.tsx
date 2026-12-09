"use client";

import type { ReactNode } from "react";
import { cx } from "@/lib/cx";
import { statusText, statusTone } from "@/lib/interpolation";

export function StatusBadge({
  status,
  size = "sm",
  showText = true,
}: {
  status: number;
  size?: "xs" | "sm" | "md";
  showText?: boolean;
}) {
  const tone = statusTone(status);
  const color =
    tone === "success"
      ? "var(--semantic-success)"
      : tone === "warning"
      ? "var(--semantic-warning)"
      : tone === "info"
      ? "var(--semantic-info)"
      : "var(--semantic-error)";
  return (
    <span
      className={cx(
        "inline-flex items-center gap-1.5 rounded-[4px] border font-mono font-semibold tabular",
        size === "xs"
          ? "px-1.5 py-[1px] text-[10px]"
          : size === "md"
          ? "px-2.5 py-1 text-[12px]"
          : "px-2 py-[2px] text-[10.5px]"
      )}
      style={{
        color,
        borderColor: `color-mix(in srgb, ${color} 28%, transparent)`,
        background: `color-mix(in srgb, ${color} 10%, transparent)`,
      }}
    >
      <span
        className="h-1.5 w-1.5 rounded-full"
        style={{ background: color }}
      />
      {status === 0 ? "ERR" : status}
      {showText && (
        <span className="font-sans font-medium opacity-80">
          {statusText(status)}
        </span>
      )}
    </span>
  );
}

export function SignalDot({
  status,
  label,
}: {
  status: "live" | "connecting" | "reconnecting" | "offline";
  label?: boolean;
}) {
  const color =
    status === "live"
      ? "var(--semantic-success)"
      : status === "connecting"
      ? "var(--semantic-warning)"
      : status === "reconnecting"
      ? "var(--semantic-warning)"
      : "var(--text-faint)";
  return (
    <span className="inline-flex items-center gap-1.5 font-mono text-[10.5px] uppercase tracking-[0.08em] text-[var(--text-muted)]">
      <span
        className={cx(
          "h-[5px] w-[5px] rounded-full",
          status === "live" && "pulse-dot"
        )}
        style={{ background: color }}
      />
      {label && status}
    </span>
  );
}

export function SectionLabel({
  children,
  right,
}: {
  children: ReactNode;
  right?: ReactNode;
}) {
  return (
    <div className="flex items-center justify-between gap-3">
      <span className="eyebrow">{children}</span>
      {right}
    </div>
  );
}
