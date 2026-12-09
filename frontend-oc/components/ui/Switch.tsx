"use client";

import { cx } from "@/lib/cx";

interface SwitchProps {
  checked: boolean;
  onChange: (checked: boolean) => void;
  label?: string;
  size?: "sm" | "md";
}

export function Switch({ checked, onChange, label, size = "md" }: SwitchProps) {
  const width = size === "sm" ? 28 : 34;
  const height = size === "sm" ? 16 : 19;
  const knob = size === "sm" ? 11 : 14;
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      onClick={() => onChange(!checked)}
      className={cx(
        "inline-flex items-center gap-2.5 select-none cursor-pointer text-[12px] text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
      )}
    >
      <span
        style={{ width, height, padding: 2 }}
        className={cx(
          "relative inline-flex shrink-0 items-center rounded-full transition-colors duration-150",
          checked
            ? "bg-[var(--accent)]"
            : "bg-[var(--bg-elevated)] border border-[var(--border-default)]"
        )}
      >
        <span
          style={{
            width: knob,
            height: knob,
            transform: checked
              ? `translateX(${width - knob - (size === "sm" ? 4 : 6)}px)`
              : "translateX(0px)",
          }}
          className={cx(
            "block rounded-full transition-transform duration-150",
            checked
              ? "bg-[var(--accent-foreground)]"
              : "bg-[var(--text-muted)]"
          )}
        />
      </span>
      {label && <span>{label}</span>}
    </button>
  );
}
