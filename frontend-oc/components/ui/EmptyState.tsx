import type { ReactNode } from "react";
import { cx } from "@/lib/cx";

interface EmptyStateProps {
  icon?: ReactNode;
  title: string;
  description?: string;
  action?: ReactNode;
  compact?: boolean;
  className?: string;
}

export function EmptyState({
  icon,
  title,
  description,
  action,
  compact = false,
  className,
}: EmptyStateProps) {
  return (
    <div
      className={cx(
        "flex flex-col items-center justify-center text-center",
        compact ? "py-9 px-6" : "py-16 px-8",
        className
      )}
    >
      {icon && (
        <div className="relative mb-4 flex h-12 w-12 items-center justify-center rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-muted)]">
          <span className="absolute -top-px left-1/2 h-px w-4 -translate-x-1/2 bg-[var(--accent)]" />
          {icon}
        </div>
      )}
      <h3 className="font-display text-[16px] font-semibold tracking-[-0.02em] text-[var(--text-primary)]">
        {title}
      </h3>
      {description && (
        <p className="mt-1.5 max-w-[320px] text-[12.5px] leading-relaxed text-[var(--text-muted)]">
          {description}
        </p>
      )}
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}
