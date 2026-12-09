"use client";

import { Braces, X } from "lucide-react";
import { cx } from "@/lib/cx";

interface VariableChipProps {
  name: string;
  resolved?: boolean;
  value?: string;
  secret?: boolean;
  onRemove?: () => void;
  onClick?: () => void;
  size?: "xs" | "sm";
  showBraces?: boolean;
  className?: string;
}

export function VariableChip({
  name,
  resolved = true,
  value,
  secret = false,
  onRemove,
  onClick,
  size = "sm",
  showBraces = true,
  className,
}: VariableChipProps) {
  const content = (
    <>
      <Braces
        size={size === "xs" ? 9 : 10}
        className="shrink-0 opacity-55"
      />
      <span className="font-mono font-semibold tracking-[-0.01em]">
        {showBraces ? `{{${name}}}` : name}
      </span>
      {value !== undefined && (
        <span
          className={cx(
            "font-mono font-normal truncate max-w-[150px]",
            resolved ? "text-[var(--text-muted)]" : "text-[var(--semantic-warning)]"
          )}
        >
          {secret ? "••••••" : value || "unresolved"}
        </span>
      )}
      {onRemove && (
        <span
          role="button"
          tabIndex={0}
          onClick={(event) => {
            event.stopPropagation();
            onRemove();
          }}
          onKeyDown={(event) => {
            if (event.key === "Enter") onRemove();
          }}
          className="ml-0.5 rounded-sm p-0.5 opacity-50 hover:opacity-100 hover:bg-[var(--bg-hover)]"
          aria-label={`Remove ${name}`}
        >
          <X size={10} />
        </span>
      )}
    </>
  );

  const classes = cx(
    "inline-flex items-center gap-1.5 rounded-[4px] border align-middle transition-colors",
    size === "xs" ? "px-1.5 py-[2px] text-[10px]" : "px-2 py-[3px] text-[11px]",
    resolved
      ? "border-[color-mix(in_srgb,var(--accent)_30%,transparent)] bg-[var(--bg-active)] text-[var(--accent-ink)]"
      : "border-[color-mix(in_srgb,var(--semantic-warning)_35%,transparent)] bg-[color-mix(in_srgb,var(--semantic-warning)_10%,transparent)] text-[var(--semantic-warning)]",
    onClick && "cursor-pointer hover:border-[var(--border-accent)]",
    className
  );

  if (onClick) {
    return (
      <button type="button" onClick={onClick} className={classes}>
        {content}
      </button>
    );
  }
  return <span className={classes}>{content}</span>;
}
