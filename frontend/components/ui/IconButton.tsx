"use client";

import React from "react";
import { cx } from "@/lib/cx";

interface IconButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  label: string;
  active?: boolean;
  size?: number;
  tone?: "default" | "accent" | "danger";
}

export function IconButton({
  label,
  active = false,
  size = 30,
  tone = "default",
  className,
  children,
  ...rest
}: IconButtonProps) {
  return (
    <button
      {...rest}
      type={rest.type ?? "button"}
      aria-label={label}
      data-tip={label}
      data-active={active ? "true" : "false"}
      className={cx(
        "icon-btn",
        tone === "danger" && "hover:!text-[var(--semantic-error)]",
        className
      )}
      style={{ width: size, height: size }}
    >
      {children}
    </button>
  );
}
