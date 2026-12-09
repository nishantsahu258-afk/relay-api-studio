"use client";

import React, {
  forwardRef,
  useEffect,
  useImperativeHandle,
  useMemo,
  useRef,
  useState,
} from "react";
import { EditorState, Range, StateEffect, StateField } from "@codemirror/state";
import {
  Decoration,
  EditorView,
  keymap,
  placeholder as cmPlaceholder,
  drawSelection,
  type DecorationSet,
} from "@codemirror/view";
import { defaultKeymap, history, historyKeymap } from "@codemirror/commands";
import {
  autocompletion,
  closeBrackets,
  type CompletionContext,
} from "@codemirror/autocomplete";
import { json } from "@codemirror/lang-json";
import {
  HighlightStyle,
  bracketMatching,
  syntaxHighlighting,
} from "@codemirror/language";
import { tags } from "@lezer/highlight";
import { Braces, Search, X } from "lucide-react";
import { EnvVariable } from "@/types/relay";
import { VariableChip } from "@/components/ui/VariableChip";
import { cx } from "@/lib/cx";

const setEnvNames = StateEffect.define<Set<string>>();

interface VariableState {
  decorations: DecorationSet;
  names: Set<string>;
}

function buildDecorations(doc: string, names: Set<string>): DecorationSet {
  const ranges: Range<Decoration>[] = [];
  const regex = /\{\{\s*([a-zA-Z0-9_.-]+)\s*\}\}/g;
  let match: RegExpExecArray | null;
  while ((match = regex.exec(doc)) !== null) {
    const start = match.index;
    const end = start + match[0].length;
    const resolved = names.has(match[1]);
    ranges.push(
      Decoration.mark({
        class: resolved ? "cm-var-token" : "cm-var-token-unresolved",
      }).range(start, end)
    );
    if (match[0].startsWith("{{")) {
      ranges.push(Decoration.mark({ class: "cm-var-brace" }).range(start, start + 2));
    }
    if (match[0].endsWith("}}")) {
      ranges.push(Decoration.mark({ class: "cm-var-brace" }).range(end - 2, end));
    }
    ranges.push(
      Decoration.mark({ class: "cm-var-name" }).range(start + 2, end - 2)
    );
  }
  return Decoration.set(
    ranges.sort((a, b) => a.from - b.from || a.to - b.to),
    true
  );
}

const variableField = StateField.define<VariableState>({
  create() {
    return { decorations: Decoration.none, names: new Set() };
  },
  update(value, tr) {
    let names = value.names;
    let refresh = false;
    for (const effect of tr.effects) {
      if (effect.is(setEnvNames)) {
        names = effect.value;
        refresh = true;
      }
    }
    if (tr.docChanged || refresh) {
      return {
        names,
        decorations: buildDecorations(tr.state.doc.toString(), names),
      };
    }
    return { names, decorations: value.decorations.map(tr.changes) };
  },
  provide: (field) => EditorView.decorations.from(field, (value) => value.decorations),
});

const jsonHighlight = HighlightStyle.define([
  { tag: tags.propertyName, color: "var(--code-key)" },
  { tag: tags.string, color: "var(--code-string)" },
  { tag: tags.number, color: "var(--code-number)" },
  { tag: [tags.bool, tags.null], color: "var(--code-bool)" },
  { tag: tags.punctuation, color: "var(--code-punct)" },
  { tag: tags.invalid, color: "var(--semantic-error)" },
]);

export interface VariableEditorHandle {
  focus: () => void;
  insertVariable: (name: string) => void;
  getValue: () => string;
}

interface VariableEditorProps {
  value: string;
  onChange: (value: string) => void;
  envVars: Record<string, string>;
  variables?: EnvVariable[];
  placeholder?: string;
  ariaLabel?: string;
  singleLine?: boolean;
  showPicker?: boolean;
  code?: boolean;
  minHeight?: number;
  onSend?: () => void;
  className?: string;
  autoFocus?: boolean;
  onBlur?: () => void;
  readOnly?: boolean;
}

export const VariableEditor = forwardRef<
  VariableEditorHandle,
  VariableEditorProps
>(function VariableEditor(
  {
    value,
    onChange,
    envVars,
    variables,
    placeholder = "",
    ariaLabel = "Text editor",
    singleLine = true,
    showPicker = false,
    code = false,
    minHeight,
    onSend,
    className,
    autoFocus = false,
    onBlur,
    readOnly = false,
  },
  ref
) {
  const hostRef = useRef<HTMLDivElement>(null);
  const viewRef = useRef<EditorView | null>(null);
  const onChangeRef = useRef(onChange);
  const onSendRef = useRef(onSend);
  const onBlurRef = useRef(onBlur);
  const envRef = useRef(envVars);
  const [pickerOpen, setPickerOpen] = useState(false);
  const [pickerQuery, setPickerQuery] = useState("");

  onChangeRef.current = onChange;
  onSendRef.current = onSend;
  onBlurRef.current = onBlur;
  envRef.current = envVars;

  const envNames = useMemo(
    () => new Set(Object.keys(envVars)),
    [envVars]
  );

  const pickerVariables = useMemo(() => {
    if (variables) return variables.filter((variable) => variable.enabled);
    return Object.entries(envVars).map(([key, val]) => ({
      id: key,
      key,
      value: val,
      secret: false,
      enabled: true,
    }));
  }, [variables, envVars]);

  const filteredVariables = useMemo(() => {
    const query = pickerQuery.trim().toLowerCase();
    if (!query) return pickerVariables;
    return pickerVariables.filter(
      (variable) =>
        variable.key.toLowerCase().includes(query) ||
        variable.value.toLowerCase().includes(query)
    );
  }, [pickerVariables, pickerQuery]);

  useEffect(() => {
    if (!hostRef.current) return;

    const completionSource = (context: CompletionContext) => {
      const word = context.matchBefore(/\{\{[a-zA-Z0-9_.-]*$/);
      if (!word) return null;
      const entries = Object.entries(envRef.current);
      const options = entries.map(([name, val]) => ({
        label: name,
        detail: val && val.length > 38 ? `${val.slice(0, 38)}…` : val,
        type: "variable",
        apply: (
          view: EditorView,
          _completion: { label: string },
          from: number,
          to: number
        ) => {
          const after = view.state.doc.sliceString(to);
          const insert = after.startsWith("}}")
            ? _completion.label
            : `${_completion.label}}}`;
          view.dispatch({
            changes: { from, to, insert },
            selection: { anchor: from + insert.length },
          });
        },
      }));
      return {
        from: word.from + 2,
        options,
        validFor: /^[a-zA-Z0-9_.-]*$/,
      };
    };

    const extensions = [
      history(),
      drawSelection(),
      bracketMatching(),
      closeBrackets(),
      autocompletion({
        override: [completionSource],
        activateOnTyping: true,
        icons: false,
        maxRenderedOptions: 10,
        closeOnBlur: true,
      }),
      keymap.of([
        ...defaultKeymap,
        ...historyKeymap,
        {
          key: "Mod-Enter",
          run: () => {
            onSendRef.current?.();
            return true;
          },
        },
        ...(singleLine
          ? [
              {
                key: "Enter",
                run: () => true,
              },
            ]
          : []),
      ]),
      cmPlaceholder(placeholder),
      variableField,
      EditorView.updateListener.of((update) => {
        if (update.docChanged) {
          onChangeRef.current(update.state.doc.toString());
        }
        if (update.focusChanged && !update.view.hasFocus) {
          onBlurRef.current?.();
        }
      }),
      EditorView.theme({
        "&": {
          backgroundColor: "transparent",
          color: "var(--text-primary)",
          fontSize: code ? "12.5px" : "13px",
          height: singleLine ? "100%" : "100%",
        },
        ".cm-content": {
          fontFamily: "var(--font-mono-stack)",
          padding: singleLine ? "9px 10px" : "10px 12px",
          minHeight: singleLine ? "36px" : `${minHeight ?? 160}px`,
          caretColor: "var(--accent)",
        },
        ".cm-scroller": {
          fontFamily: "var(--font-mono-stack)",
          lineHeight: "1.6",
          overflowX: singleLine ? "auto" : "auto",
          overflowY: singleLine ? "hidden" : "auto",
        },
        ".cm-line": {
          padding: "0",
        },
        "&.cm-focused": {
          outline: "none",
        },
        ".cm-selectionBackground, ::selection": {
          backgroundColor: "var(--selection) !important",
        },
      }),
      EditorState.readOnly.of(readOnly),
      EditorView.editable.of(!readOnly),
      ...(code
        ? [json(), syntaxHighlighting(jsonHighlight), EditorView.lineWrapping]
        : []),
      ...(!singleLine && !code ? [EditorView.lineWrapping] : []),
    ];

    const state = EditorState.create({
      doc: value,
      extensions,
    });
    const view = new EditorView({ state, parent: hostRef.current });
    viewRef.current = view;
    view.dispatch({ effects: setEnvNames.of(envNames) });
    if (autoFocus) view.focus();
    return () => {
      view.destroy();
      viewRef.current = null;
    };
    // The editor is created once; reactive props flow through refs/effects.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const view = viewRef.current;
    if (!view) return;
    const current = view.state.doc.toString();
    if (current !== value) {
      view.dispatch({
        changes: { from: 0, to: current.length, insert: value },
      });
    }
  }, [value]);

  useEffect(() => {
    viewRef.current?.dispatch({ effects: setEnvNames.of(envNames) });
  }, [envNames]);

  useImperativeHandle(ref, () => ({
    focus: () => viewRef.current?.focus(),
    insertVariable: (name: string) => {
      const view = viewRef.current;
      if (!view) return;
      const { from, to } = view.state.selection.main;
      const insert = `{{${name}}}`;
      view.dispatch({
        changes: { from, to, insert },
        selection: { anchor: from + insert.length },
      });
      view.focus();
      setPickerOpen(false);
      setPickerQuery("");
    },
    getValue: () => viewRef.current?.state.doc.toString() ?? value,
  }));

  return (
    <div
      className={cx(
        "relative flex min-w-0 flex-1 items-stretch overflow-visible",
        className
      )}
    >
      <div
        ref={hostRef}
        className={cx(
          "min-w-0 flex-1",
          singleLine ? "overflow-hidden" : "overflow-hidden"
        )}
        style={singleLine ? undefined : { minHeight }}
        aria-label={ariaLabel}
      />
      {showPicker && (
        <button
          type="button"
          onClick={() => {
            setPickerOpen((prev) => !prev);
            setPickerQuery("");
          }}
          className="flex shrink-0 items-center border-l border-[var(--border-subtle)] px-2.5 text-[var(--text-faint)] transition-colors hover:text-[var(--accent)]"
          data-tip="Insert environment variable"
          aria-label="Insert environment variable"
        >
          <Braces size={13} />
        </button>
      )}

      {pickerOpen && (
        <div className="absolute right-0 top-full z-50 mt-2 w-[320px] overflow-hidden rounded-lg border border-[var(--border-default)] bg-[var(--bg-elevated)] shadow-[var(--shadow-float)] anim-rise">
          <div className="flex items-center justify-between border-b border-[var(--border-subtle)] px-3 py-2">
            <span className="eyebrow">
              Environment variables
            </span>
            <button
              type="button"
              onClick={() => setPickerOpen(false)}
              className="text-[var(--text-muted)] hover:text-[var(--text-primary)]"
              aria-label="Close variable picker"
            >
              <X size={12} />
            </button>
          </div>
          <div className="flex items-center gap-2 border-b border-[var(--border-subtle)] px-3 py-2">
            <Search size={12} className="text-[var(--text-faint)]" />
            <input
              className="w-full bg-transparent text-[12px] text-[var(--text-primary)] outline-none placeholder:text-[var(--text-faint)]"
              placeholder="Filter variables…"
              value={pickerQuery}
              onChange={(event) => setPickerQuery(event.target.value)}
              autoFocus
            />
          </div>
          <div className="max-h-[240px] overflow-y-auto p-1.5">
            {filteredVariables.length === 0 ? (
              <div className="px-2 py-4 text-center text-[11.5px] text-[var(--text-muted)]">
                No variables in this environment.
              </div>
            ) : (
              filteredVariables.map((variable) => (
                <button
                  key={variable.id}
                  type="button"
                  onMouseDown={(event) => event.preventDefault()}
                  onClick={() => {
                    const view = viewRef.current;
                    if (!view) return;
                    const { from, to } = view.state.selection.main;
                    const insert = `{{${variable.key}}}`;
                    view.dispatch({
                      changes: { from, to, insert },
                      selection: { anchor: from + insert.length },
                    });
                    view.focus();
                    setPickerOpen(false);
                  }}
                  className="flex w-full items-center justify-between gap-3 rounded-[5px] px-2 py-1.5 text-left transition-colors hover:bg-[var(--bg-hover)]"
                >
                  <VariableChip
                    name={variable.key}
                    resolved
                    size="xs"
                    className="pointer-events-none"
                  />
                  <span className="truncate font-mono text-[10.5px] text-[var(--text-muted)]">
                    {variable.secret ? "••••••" : variable.value}
                  </span>
                </button>
              ))
            )}
          </div>
          <div className="border-t border-[var(--border-subtle)] px-3 py-2 font-mono text-[10px] text-[var(--text-faint)]">
            ↵ insert · esc close · syntax {"{{name}}"}
          </div>
        </div>
      )}
    </div>
  );
});
