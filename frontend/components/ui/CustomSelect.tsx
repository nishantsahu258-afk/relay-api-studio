"use client";

import { useEffect, useRef, useState } from "react";
import type { ReactNode } from "react";
import { Check, ChevronDown } from "lucide-react";
import { cx } from "@/lib/cx";

export interface SelectOption<T extends string = string> {
  value: T;
  label: string;
  color?: string;
  hint?: string;
  description?: string;
  badge?: string;
}

interface CustomSelectProps<T extends string = string> {
  value: T;
  options: SelectOption<T>[];
  onChange: (value: T) => void;
  ariaLabel?: string;
  className?: string;
  triggerClassName?: string;
  align?: "left" | "right";
  icon?: ReactNode;
  showChevron?: boolean;
  width?: number;
  dense?: boolean;
}

export function CustomSelect<T extends string = string>({
  value,
  options,
  onChange,
  ariaLabel,
  className = "",
  triggerClassName = "",
  align = "left",
  icon,
  showChevron = true,
  width = 210,
  dense = false,
}: CustomSelectProps<T>) {
  const [open, setOpen] = useState(false);
  const [activeIndex, setActiveIndex] = useState(0);
  const containerRef = useRef<HTMLDivElement>(null);
  const selected = options.find((option) => option.value === value) ?? options[0];

  useEffect(() => {
    const onPointer = (event: MouseEvent) => {
      if (
        containerRef.current &&
        !containerRef.current.contains(event.target as Node)
      ) {
        setOpen(false);
      }
    };
    document.addEventListener("mousedown", onPointer);
    return () => document.removeEventListener("mousedown", onPointer);
  }, []);

  useEffect(() => {
    if (open) {
      const index = options.findIndex((option) => option.value === value);
      setActiveIndex(index >= 0 ? index : 0);
    }
  }, [open, options, value]);

  const commit = (option: SelectOption<T>) => {
    onChange(option.value);
    setOpen(false);
  };

  return (
    <div ref={containerRef} className={cx("relative inline-block", className)}>
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        onKeyDown={(event) => {
          if (event.key === "ArrowDown" || event.key === "Enter" || event.key === " ") {
            event.preventDefault();
            setOpen(true);
          }
        }}
        aria-label={ariaLabel}
        aria-expanded={open}
        aria-haspopup="listbox"
        className={cx(
          "flex cursor-pointer select-none items-center justify-between gap-2 rounded-[5px] transition-colors",
          triggerClassName
        )}
      >
        <span className="flex min-w-0 items-center gap-2">
          {icon}
          {selected?.color && (
            <span
              className="h-1.5 w-1.5 rounded-full shrink-0"
              style={{ background: selected.color }}
            />
          )}
          <span
            className="truncate"
            style={selected?.color ? { color: selected.color } : undefined}
          >
            {selected?.label}
          </span>
        </span>
        {showChevron && (
          <ChevronDown
            size={12}
            className={cx(
              "shrink-0 text-[var(--text-faint)] transition-transform duration-150",
              open && "rotate-180"
            )}
          />
        )}
      </button>

      {open && (
        <div
          role="listbox"
          style={{ width }}
          className={cx(
            "absolute top-full z-[60] mt-1.5 overflow-hidden rounded-lg border border-[var(--border-default)] bg-[var(--bg-elevated)] p-1 shadow-[var(--shadow-float)] anim-rise",
            align === "right" ? "right-0" : "left-0"
          )}
          onKeyDown={(event) => {
            if (event.key === "ArrowDown") {
              event.preventDefault();
              setActiveIndex((prev) => (prev + 1) % options.length);
            } else if (event.key === "ArrowUp") {
              event.preventDefault();
              setActiveIndex(
                (prev) => (prev - 1 + options.length) % options.length
              );
            } else if (event.key === "Enter") {
              event.preventDefault();
              if (options[activeIndex]) commit(options[activeIndex]);
            } else if (event.key === "Escape") {
              event.preventDefault();
              setOpen(false);
            }
          }}
          tabIndex={-1}
        >
          {options.map((option, index) => {
            const isSelected = option.value === value;
            return (
              <button
                key={option.value}
                type="button"
                role="option"
                aria-selected={isSelected}
                onMouseEnter={() => setActiveIndex(index)}
                onClick={() => commit(option)}
                className={cx(
                  "flex w-full items-start justify-between gap-3 rounded-[5px] px-2.5 text-left transition-colors",
                  dense ? "py-[6px]" : "py-[7px]",
                  index === activeIndex
                    ? "bg-[var(--bg-hover)]"
                    : "bg-transparent"
                )}
              >
                <span className="min-w-0">
                  <span
                    className="flex items-center gap-2 text-[12.5px] font-medium"
                    style={option.color ? { color: option.color } : undefined}
                  >
                    {option.label}
                    {option.badge && (
                      <span className="font-mono text-[9.5px] uppercase tracking-wider text-[var(--text-faint)]">
                        {option.badge}
                      </span>
                    )}
                  </span>
                  {option.description && (
                    <span className="mt-0.5 block text-[11px] text-[var(--text-muted)]">
                      {option.description}
                    </span>
                  )}
                </span>
                <span className="flex shrink-0 items-center gap-2 pt-0.5">
                  {option.hint && (
                    <span className="font-mono text-[10.5px] text-[var(--text-faint)]">
                      {option.hint}
                    </span>
                  )}
                  {isSelected && (
                    <Check size={12} style={{ color: "var(--accent)" }} />
                  )}
                </span>
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
