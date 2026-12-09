"use client";

import { Check as CheckIcon } from "lucide-react";
import { cx } from "@/lib/cx";

interface CheckProps {
  checked: boolean;
  onChange: (checked: boolean) => void;
  label?: string;
  disabled?: boolean;
}

export function Check({ checked, onChange, label, disabled }: CheckProps) {
  return (
    <button
      type="button"
      role="checkbox"
      aria-checked={checked}
      disabled={disabled}
      onClick={() => onChange(!checked)}
      className={cx(
        "inline-flex items-center gap-2.5 text-[12.5px] text-[var(--text-secondary)] hover:text-[var(--text-primary)] cursor-pointer select-none",
        disabled && "opacity-40 cursor-not-allowed"
      )}
    >
      <span
        className={cx(
          "h-[17px] w-[17px] rounded-[3px] border flex items-center justify-center transition-colors",
          checked
            ? "bg-[var(--accent)] border-[var(--accent)] text-[var(--accent-foreground)]"
            : "bg-[var(--bg-app)] border-[var(--border-strong)]"
        )}
      >
        {checked && <CheckIcon size={12} strokeWidth={3} />}
      </span>
      {label && <span>{label}</span>}
    </button>
  );
}
