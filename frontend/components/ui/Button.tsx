"use client";

import React from "react";
import { cx } from "@/lib/cx";
import { Spinner } from "@/components/ui/Spinner";

type Variant =
  | "primary"
  | "secondary"
  | "ghost"
  | "danger"
  | "outline-accent";

type Size = "xs" | "sm" | "md" | "lg";

const VARIANTS: Record<Variant, string> = {
  primary: "btn btn-primary",
  secondary: "btn btn-secondary",
  ghost: "btn btn-ghost",
  danger: "btn btn-danger",
  "outline-accent":
    "btn border-[var(--border-accent)] bg-transparent text-[var(--accent-ink)] hover:bg-[var(--bg-active)]",
};

const SIZES: Record<Size, string> = {
  xs: "!px-2 !py-1.5 !text-[11px] !gap-1.5",
  sm: "!px-2.5 !py-2 !text-[12px] !gap-1.5",
  md: "",
  lg: "!px-5 !py-3 !text-[13px] !gap-2",
};

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: Variant;
  size?: Size;
  loading?: boolean;
  icon?: React.ReactNode;
  trailing?: React.ReactNode;
}

export function Button({
  variant = "secondary",
  size = "md",
  loading = false,
  icon,
  trailing,
  className,
  disabled,
  children,
  ...rest
}: ButtonProps) {
  return (
    <button
      {...rest}
      disabled={disabled || loading}
      className={cx(VARIANTS[variant], SIZES[size], className)}
    >
      {loading ? <Spinner size={13} /> : icon}
      {children}
      {trailing}
    </button>
  );
}
