"use client";

import React, { useEffect, useMemo, useRef } from "react";
import { createPortal } from "react-dom";
import { Check } from "lucide-react";
import { cx } from "@/lib/cx";

export interface MenuItem {
  id: string;
  label: string;
  icon?: React.ReactNode;
  shortcut?: string;
  hint?: string;
  danger?: boolean;
  disabled?: boolean;
  checked?: boolean;
  onSelect?: () => void;
  separator?: boolean;
}

interface ContextMenuProps {
  open: boolean;
  x: number;
  y: number;
  items: MenuItem[];
  onClose: () => void;
  header?: string;
  width?: number;
}

export function ContextMenu({
  open,
  x,
  y,
  items,
  onClose,
  header,
  width = 224,
}: ContextMenuProps) {
  const ref = useRef<HTMLDivElement>(null);

  const position = useMemo(() => {
    if (typeof window === "undefined") return { left: x, top: y };
    const height = items.length * 31 + (header ? 34 : 0) + 12;
    return {
      left: Math.max(8, Math.min(x, window.innerWidth - width - 8)),
      top: Math.max(8, Math.min(y, window.innerHeight - height - 8)),
    };
  }, [x, y, items.length, header, width]);

  useEffect(() => {
    if (!open) return;
    const onPointer = (event: MouseEvent) => {
      if (ref.current && !ref.current.contains(event.target as Node)) {
        onClose();
      }
    };
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    document.addEventListener("mousedown", onPointer);
    document.addEventListener("keydown", onKey);
    window.addEventListener("resize", onClose);
    return () => {
      document.removeEventListener("mousedown", onPointer);
      document.removeEventListener("keydown", onKey);
      window.removeEventListener("resize", onClose);
    };
  }, [open, onClose]);

  if (!open || typeof document === "undefined") return null;

  return createPortal(
    <div
      ref={ref}
      role="menu"
      style={{ left: position.left, top: position.top, width }}
      className="fixed z-[90] rounded-lg border border-[var(--border-default)] bg-[var(--bg-elevated)] p-1.5 shadow-[var(--shadow-float)] anim-rise"
    >
      {header && (
        <div className="px-2.5 pt-1.5 pb-2 mb-1 border-b border-[var(--border-subtle)] eyebrow truncate">
          {header}
        </div>
      )}
      {items.map((item) =>
        item.separator ? (
          <div
            key={item.id}
            className="my-1 h-px bg-[var(--border-subtle)]"
            role="separator"
          />
        ) : (
          <button
            key={item.id}
            type="button"
            role="menuitem"
            disabled={item.disabled}
            onClick={() => {
              if (item.disabled) return;
              item.onSelect?.();
              onClose();
            }}
            className={cx(
              "group flex w-full items-center gap-2.5 rounded-[5px] px-2.5 py-[7px] text-left text-[12.5px] transition-colors",
              item.disabled
                ? "cursor-not-allowed text-[var(--text-faint)]"
                : item.danger
                ? "text-[var(--semantic-error)] hover:bg-[color-mix(in_srgb,var(--semantic-error)_10%,transparent)]"
                : "text-[var(--text-secondary)] hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)]"
            )}
          >
            <span className="flex h-4 w-4 shrink-0 items-center justify-center opacity-70">
              {item.checked ? (
                <Check size={12} style={{ color: "var(--accent)" }} />
              ) : (
                item.icon
              )}
            </span>
            <span className="flex-1 truncate">{item.label}</span>
            {item.hint && (
              <span className="font-mono text-[10.5px] text-[var(--text-faint)] truncate max-w-[74px]">
                {item.hint}
              </span>
            )}
            {item.shortcut && (
              <kbd className="kbd !h-[17px] !min-w-[17px] !text-[10px]">
                {item.shortcut}
              </kbd>
            )}
          </button>
        )
      )}
    </div>,
    document.body
  );
}
