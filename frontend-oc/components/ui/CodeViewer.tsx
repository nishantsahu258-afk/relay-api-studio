"use client";

import React, { Fragment, useMemo } from "react";
import { cx } from "@/lib/cx";

interface CodeViewerProps {
  code: string;
  language?: "json" | "raw";
  showLineNumbers?: boolean;
  searchQuery?: string;
  wrap?: boolean;
  className?: string;
}

function searchParts(text: string, query: string): React.ReactNode {
  if (!query || !text) return text;
  const lower = text.toLowerCase();
  const needle = query.toLowerCase();
  const nodes: React.ReactNode[] = [];
  let cursor = 0;
  let index = lower.indexOf(needle);
  let key = 0;
  while (index >= 0) {
    if (index > cursor) nodes.push(text.slice(cursor, index));
    nodes.push(
      <mark
        key={`mark-${key++}`}
        className="rounded-[2px] bg-[var(--accent)]/25 text-inherit"
      >
        {text.slice(index, index + query.length)}
      </mark>
    );
    cursor = index + query.length;
    index = lower.indexOf(needle, cursor);
  }
  if (cursor < text.length) nodes.push(text.slice(cursor));
  return nodes.length > 0 ? nodes : text;
}

function highlightJsonLine(line: string, query: string): React.ReactNode {
  const tokenRegex =
    /("(?:\\.|[^"\\])*")\s*(:)|("(?:\\.|[^"\\])*")|\b(true|false|null)\b|(-?\d+(?:\.\d+)?(?:[eE][+-]?\d+)?)|([{}[\],:])/g;
  const parts: React.ReactNode[] = [];
  let lastIndex = 0;
  let match: RegExpExecArray | null;
  let key = 0;

  while ((match = tokenRegex.exec(line)) !== null) {
    if (match.index > lastIndex) {
      parts.push(
        <Fragment key={`plain-${key++}`}>
          {searchParts(line.slice(lastIndex, match.index), query)}
        </Fragment>
      );
    }
    const [, keyStr, colon, strVal, boolNull, numVal, punct] = match;
    if (keyStr && colon) {
      parts.push(
        <span key={`k-${key++}`} className="cm-json-key">
          {searchParts(keyStr, query)}
        </span>,
        <span key={`c-${key++}`} className="cm-json-punct">
          {colon}
        </span>
      );
    } else if (strVal) {
      parts.push(
        <span key={`s-${key++}`} className="cm-json-string">
          {searchParts(strVal, query)}
        </span>
      );
    } else if (boolNull) {
      parts.push(
        <span
          key={`b-${key++}`}
          className={
            boolNull === "null" ? "cm-json-null" : "cm-json-bool"
          }
        >
          {boolNull}
        </span>
      );
    } else if (numVal) {
      parts.push(
        <span key={`n-${key++}`} className="cm-json-number">
          {numVal}
        </span>
      );
    } else if (punct) {
      parts.push(
        <span key={`p-${key++}`} className="cm-json-punct">
          {punct}
        </span>
      );
    }
    lastIndex = tokenRegex.lastIndex;
  }

  if (lastIndex < line.length) {
    parts.push(
      <Fragment key={`tail-${key++}`}>
        {searchParts(line.slice(lastIndex), query)}
      </Fragment>
    );
  }

  return parts.length > 0 ? parts : line;
}

export function CodeViewer({
  code,
  language = "json",
  showLineNumbers = true,
  searchQuery = "",
  wrap = false,
  className = "",
}: CodeViewerProps) {
  const lines = useMemo(() => code.split("\n"), [code]);
  const query = searchQuery.trim();
  const lineNumberWidth = Math.max(2, String(lines.length).length);
  const totalMatches = useMemo(() => {
    if (!query) return 0;
    const lower = code.toLowerCase();
    const needle = query.toLowerCase();
    let count = 0;
    let index = lower.indexOf(needle);
    while (index >= 0) {
      count += 1;
      index = lower.indexOf(needle, index + Math.max(needle.length, 1));
    }
    return count;
  }, [code, query]);

  return (
    <div
      className={cx(
        "relative py-3 pb-[15px] font-mono text-[10.5px] leading-[20px] select-text",
        className
      )}
    >
      {query && (
        <div className="sticky top-0 right-0 z-10 float-right m-2 rounded-[4px] border border-[var(--border-default)] bg-[var(--bg-elevated)] px-2 py-0.5 font-mono text-[10.5px] text-[var(--text-muted)]">
          {totalMatches} match{totalMatches === 1 ? "" : "es"}
        </div>
      )}
      <div className="min-w-full">
        {lines.map((line, index) => {
          const isMatch =
            query.length > 0 && line.toLowerCase().includes(query.toLowerCase());
          return (
            <div
              key={index}
              className={cx(
                "group flex min-h-[20px]",
                isMatch
                  ? "bg-[var(--accent)]/[0.07]"
                  : "hover:bg-[var(--bg-hover)]"
              )}
            >
              {showLineNumbers && (
                <span
                  aria-hidden="true"
                  className="sticky left-0 z-[1] shrink-0 select-none bg-[var(--code-bg)] pr-[11px] text-right text-[10px] leading-[20px] text-[var(--text-faint)] group-hover:bg-[color-mix(in_srgb,var(--code-bg)_88%,var(--bg-hover))]"
                  style={{ width: `max(38px, ${lineNumberWidth + 2}ch)` }}
                >
                  {index + 1}
                </span>
              )}
              <span
                className={cx(
                  "flex-1 pl-1 pr-3 text-[var(--text-primary)]",
                  wrap ? "whitespace-pre-wrap break-all" : "whitespace-pre"
                )}
              >
                {line ? (
                  language === "json" ? (
                    highlightJsonLine(line, query)
                  ) : (
                    searchParts(line, query)
                  )
                ) : (
                  "\u200b"
                )}
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
}
