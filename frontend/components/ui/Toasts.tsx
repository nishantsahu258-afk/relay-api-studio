"use client";

import { AlertTriangle, CheckCircle2, Info, X } from "lucide-react";
import { useWorkspace } from "@/lib/workspace-store";
import { cx } from "@/lib/cx";

const TONE = {
  success: {
    icon: <CheckCircle2 size={14} />,
    color: "var(--semantic-success)",
  },
  error: {
    icon: <AlertTriangle size={14} />,
    color: "var(--semantic-error)",
  },
  info: {
    icon: <Info size={14} />,
    color: "var(--semantic-info)",
  },
} as const;

export function Toasts() {
  const { toasts, dismissToast } = useWorkspace();
  return (
    <div className="pointer-events-none fixed bottom-[64px] right-3 z-[85] flex w-[min(340px,calc(100vw-24px))] flex-col gap-2 md:bottom-3">
      {toasts.map((toast) => {
        const tone = TONE[toast.type];
        return (
          <div
            key={toast.id}
            role="status"
            className="pointer-events-auto flex items-start gap-2.5 rounded-[6px] border border-[var(--border-default)] bg-[var(--bg-elevated)] px-3 py-2.5 shadow-[var(--shadow-float)] anim-slide"
            style={{
              borderLeft: `2px solid ${tone.color}`,
            }}
          >
            <span className="mt-[1px] shrink-0" style={{ color: tone.color }}>
              {tone.icon}
            </span>
            <p className="min-w-0 flex-1 text-[12px] leading-relaxed text-[var(--text-secondary)]">
              {toast.message}
            </p>
            <button
              type="button"
              onClick={() => dismissToast(toast.id)}
              className="shrink-0 rounded-[3px] p-0.5 text-[var(--text-faint)] transition-colors hover:text-[var(--text-primary)]"
              aria-label="Dismiss notification"
            >
              <X size={11} />
            </button>
          </div>
        );
      })}
    </div>
  );
}
