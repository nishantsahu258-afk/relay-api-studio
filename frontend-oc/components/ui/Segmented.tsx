"use client";

import type { ReactNode } from "react";
import { cx } from "@/lib/cx";

interface SegmentedProps<T extends string> {
  value: T;
  options: { value: T; label: string; icon?: ReactNode; count?: number }[];
  onChange: (value: T) => void;
  size?: "xs" | "sm";
  ariaLabel?: string;
  className?: string;
}

export function Segmented<T extends string>({
  value,
  options,
  onChange,
  size = "sm",
  ariaLabel,
  className,
}: SegmentedProps<T>) {
  return (
    <div
      role="tablist"
      aria-label={ariaLabel}
      className={cx(
        "inline-flex items-center rounded-[5px] border border-[var(--border-subtle)] bg-[var(--bg-app)] p-[2px]",
        className
      )}
    >
      {options.map((option) => {
        const active = option.value === value;
        return (
          <button
            key={option.value}
            role="tab"
            aria-selected={active}
            data-value={option.value}
            onClick={() => onChange(option.value)}
            className={cx(
              "inline-flex items-center gap-1.5 rounded-[3px] transition-colors",
              size === "xs"
                ? "px-[7px] py-[3px] text-[9.5px]"
                : "px-2.5 py-[4px] text-[11.5px]",
              active
                ? "bg-[var(--bg-soft)] text-[var(--text-primary)] shadow-[inset_0_0_0_1px_var(--border-subtle)]"
                : "text-[var(--text-muted)] hover:text-[var(--text-secondary)]"
            )}
          >
            {option.icon}
            <span className="font-medium">{option.label}</span>
            {option.count !== undefined && (
              <span className="font-mono text-[9.5px] text-[var(--text-faint)]">
                {option.count}
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
}
