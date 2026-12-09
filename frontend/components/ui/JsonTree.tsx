"use client";

import { useMemo, useState } from "react";
import { ChevronRight } from "lucide-react";
import { JsonNode, buildJsonTree } from "@/lib/interpolation";
import { cx } from "@/lib/cx";

const KIND_COLOR: Record<JsonNode["kind"], string> = {
  object: "var(--semantic-info)",
  array: "var(--semantic-violet)",
  string: "var(--semantic-success)",
  number: "var(--semantic-warning)",
  boolean: "var(--semantic-violet)",
  null: "var(--text-muted)",
};

function matches(node: JsonNode, query: string): boolean {
  if (!query) return true;
  const q = query.toLowerCase();
  return (
    node.key.toLowerCase().includes(q) ||
    node.path.toLowerCase().includes(q) ||
    (node.value ?? "").toLowerCase().includes(q)
  );
}

function NodeRow({
  node,
  depth,
  query,
  defaultOpen,
}: {
  node: JsonNode;
  depth: number;
  query: string;
  defaultOpen: boolean;
}) {
  const [open, setOpen] = useState(defaultOpen || depth < 2);
  const expandable = Boolean(node.children && node.children.length > 0);
  const visibleChildren = useMemo(() => {
    if (!node.children) return [];
    if (!query) return node.children;
    const filtered = node.children.filter(
      (child) => matches(child, query) || (child.children && matches(child, query))
    );
    return filtered.length > 0 ? filtered : node.children;
  }, [node.children, query]);

  const [limit, setLimit] = useState(60);

  return (
    <div className="font-mono text-[12px] leading-[1.65]">
      <div
        className={cx(
          "group flex items-start gap-1 rounded-[3px] py-[1px] pr-2 hover:bg-[var(--bg-hover)]",
          depth === 0 && "bg-transparent"
        )}
        style={{ paddingLeft: depth * 16 + 4 }}
      >
        {expandable ? (
          <button
            type="button"
            onClick={() => setOpen((prev) => !prev)}
            className="mt-[2px] flex h-4 w-4 shrink-0 items-center justify-center rounded text-[var(--text-faint)] hover:bg-[var(--bg-elevated)] hover:text-[var(--text-primary)]"
            aria-label={open ? "Collapse node" : "Expand node"}
          >
            <ChevronRight
              size={11}
              className={cx("transition-transform", open && "rotate-90")}
            />
          </button>
        ) : (
          <span className="w-4 shrink-0" />
        )}
        <span className="shrink-0 text-[var(--semantic-info)]">
          {node.key}
        </span>
        <span className="shrink-0 text-[var(--text-faint)]">
          {node.kind === "array" ? `[${node.size}]` : ""}
        </span>
        <span
          className="ml-1 shrink-0 rounded-[2px] px-1 text-[9.5px] uppercase tracking-[0.04em]"
          style={{
            color: KIND_COLOR[node.kind],
            background: `color-mix(in srgb, ${KIND_COLOR[node.kind]} 10%, transparent)`,
          }}
        >
          {node.kind}
        </span>
        {!expandable && (
          <span className="ml-1 min-w-0 truncate text-[var(--text-secondary)]">
            {node.kind === "string" ? `"${node.value}"` : node.value}
          </span>
        )}
        {expandable && (
          <span className="ml-1 text-[10px] text-[var(--text-faint)]">
            {node.size} {node.kind === "array" ? "items" : "keys"}
          </span>
        )}
      </div>
      {expandable && open && (
        <div>
          {visibleChildren.slice(0, limit).map((child) => (
            <NodeRow
              key={child.path}
              node={child}
              depth={depth + 1}
              query={query}
              defaultOpen={Boolean(query)}
            />
          ))}
          {visibleChildren.length > limit && (
            <button
              type="button"
              onClick={() => setLimit((prev) => prev + 80)}
              className="ml-6 mt-1 font-mono text-[10.5px] text-[var(--accent-ink)] hover:underline"
            >
              Show {Math.min(80, visibleChildren.length - limit)} more…
            </button>
          )}
        </div>
      )}
    </div>
  );
}

export function JsonTree({
  value,
  query = "",
  className,
}: {
  value: unknown;
  query?: string;
  className?: string;
}) {
  const tree = useMemo(() => buildJsonTree(value), [value]);
  return (
    <div className={cx("overflow-auto p-3", className)}>
      <NodeRow node={tree} depth={0} query={query} defaultOpen />
    </div>
  );
}
