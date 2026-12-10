"use client";

import { useEffect, useState } from "react";
import { AlertTriangle } from "lucide-react";
import { Modal } from "@/components/ui/Modal";
import { Button } from "@/components/ui/Button";

interface ConfirmDialogProps {
  open: boolean;
  onClose: () => void;
  onConfirm: () => void;
  title: string;
  description: string;
  confirmLabel?: string;
  cancelLabel?: string;
  tone?: "danger" | "default";
}

export function ConfirmDialog({
  open,
  onClose,
  onConfirm,
  title,
  description,
  confirmLabel = "Confirm",
  cancelLabel = "Cancel",
  tone = "default",
}: ConfirmDialogProps) {
  return (
    <Modal
      open={open}
      onClose={onClose}
      eyebrow="Confirm action"
      title={title}
      width={440}
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            {cancelLabel}
          </Button>
          <Button
            variant={tone === "danger" ? "danger" : "primary"}
            onClick={() => {
              onConfirm();
              onClose();
            }}
            data-autofocus
          >
            {confirmLabel}
          </Button>
        </>
      }
    >
      <div className="px-5 py-5 flex gap-3.5">
        <div
          className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-md"
          style={{
            background:
              tone === "danger"
                ? "color-mix(in srgb, var(--semantic-error) 12%, transparent)"
                : "var(--bg-active)",
            color:
              tone === "danger"
                ? "var(--semantic-error)"
                : "var(--accent-ink)",
          }}
        >
          <AlertTriangle size={16} />
        </div>
        <p className="text-[13px] leading-relaxed text-[var(--text-secondary)]">
          {description}
        </p>
      </div>
    </Modal>
  );
}

interface PromptDialogProps {
  open: boolean;
  onClose: () => void;
  onSubmit: (value: string, optional: string) => void;
  title: string;
  description?: string;
  label?: string;
  placeholder?: string;
  initialValue?: string;
  confirmLabel?: string;
  optionalLabel?: string;
  optionalPlaceholder?: string;
  initialOptional?: string;
  multiline?: boolean;
}

export function PromptDialog({
  open,
  onClose,
  onSubmit,
  title,
  description,
  label = "Name",
  placeholder = "Give it a name",
  initialValue = "",
  confirmLabel = "Create",
  optionalLabel,
  optionalPlaceholder,
  initialOptional = "",
  multiline = false,
}: PromptDialogProps) {
  const [value, setValue] = useState(initialValue);
  const [optional, setOptional] = useState(initialOptional);
  const [touched, setTouched] = useState(false);

  // Seed the fields from the caller whenever the dialog opens (or the caller's
  // prefill changes). Without this, a rename dialog opened twice keeps the
  // previous, now-stale, value.
  useEffect(() => {
    if (open) {
      setValue(initialValue ?? "");
      setOptional(initialOptional ?? "");
      setTouched(false);
    }
  }, [open, initialValue, initialOptional]);

  const submit = () => {
    setTouched(true);
    if (!value.trim()) return;
    onSubmit(value.trim(), optional.trim());
    setTouched(false);
    onClose();
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      eyebrow="Workspace"
      title={title}
      description={description}
      width={460}
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            Cancel
          </Button>
          <Button variant="primary" onClick={submit}>
            {confirmLabel}
          </Button>
        </>
      }
    >
      <div className="px-5 py-5 space-y-4">
        <label className="block">
          <span className="eyebrow block mb-2">{label}</span>
          <input
            data-autofocus
            className="field"
            value={value}
            placeholder={placeholder}
            onChange={(event) => setValue(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === "Enter") {
                event.preventDefault();
                submit();
              }
            }}
          />
          {touched && !value.trim() && (
            <span className="mt-1.5 block text-[11.5px] text-[var(--semantic-error)]">
              A name is required.
            </span>
          )}
        </label>

        {optionalLabel && (
          <label className="block">
            <span className="eyebrow block mb-2">{optionalLabel}</span>
            {multiline ? (
              <textarea
                className="field min-h-[76px] resize-none"
                value={optional}
                placeholder={optionalPlaceholder}
                onChange={(event) => setOptional(event.target.value)}
              />
            ) : (
              <input
                className="field"
                value={optional}
                placeholder={optionalPlaceholder}
                onChange={(event) => setOptional(event.target.value)}
              />
            )}
          </label>
        )}
      </div>
    </Modal>
  );
}
