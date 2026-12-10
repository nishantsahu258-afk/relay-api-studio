"use client";

import { useRef, useState } from "react";
import { MoreHorizontal, Plus, X } from "lucide-react";
import { useWorkspace } from "@/lib/workspace-store";
import { METHOD_VAR } from "@/lib/constants";
import { ConfirmDialog } from "@/components/ui/Dialogs";
import { ContextMenu, MenuItem } from "@/components/ui/ContextMenu";
import { cx } from "@/lib/cx";

export function RequestTabs() {
  const {
    tabs,
    activeTab,
    selectTab,
    closeTab,
    closeTabs,
    saveTab,
    createRequest,
    dirtyTabIds,
    collections,
    duplicateRequest,
  } = useWorkspace();
  const [pendingClose, setPendingClose] = useState<{
    ids: string[];
    label: string;
  } | null>(null);
  const [menu, setMenu] = useState<{
    x: number;
    y: number;
    requestId: string;
  } | null>(null);
  const scrollerRef = useRef<HTMLDivElement>(null);

  const attemptClose = (requestId: string) => {
    const closed = closeTab(requestId);
    if (!closed) {
      const tab = tabs.find((item) => item.requestId === requestId);
      setPendingClose({
        ids: [requestId],
        label: `“${tab?.draft.name ?? "This request"}”`,
      });
    }
  };

  const attemptCloseMany = (requestIds: string[]) => {
    if (requestIds.length === 0) return;
    if (closeTabs(requestIds)) return;
    setPendingClose({
      ids: requestIds,
      label:
        requestIds.length === 1
          ? `“${
              tabs.find((tab) => tab.requestId === requestIds[0])?.draft.name ??
              "This request"
            }”`
          : `${requestIds.length} tabs`,
    });
  };

  const pendingCollection = collections.find(
    (collection) => collection.id === tabs.find((tab) => tab.requestId === pendingClose?.ids[0])?.collectionId
  );

  const menuTab = tabs.find((tab) => tab.requestId === menu?.requestId);
  const menuItems = (): MenuItem[] => {
    if (!menuTab) return [];
    const collection = collections.find(
      (item) => item.id === menuTab.collectionId
    );
    return [
      {
        id: "save",
        label: "Save request",
        hint: "⌘S",
        onSelect: () => saveTab(menuTab.requestId),
        disabled: !dirtyTabIds.has(menuTab.requestId),
      },
      {
        id: "duplicate",
        label: "Duplicate",
        onSelect: () => {
          if (collection) duplicateRequest(collection.id, menuTab.draft);
        },
      },
      { id: "sep-1", label: "", separator: true },
      {
        id: "close",
        label: "Close tab",
        onSelect: () => attemptClose(menuTab.requestId),
      },
      {
        id: "close-others",
        label: "Close other tabs",
        onSelect: () => {
          attemptCloseMany(
            tabs
              .filter((tab) => tab.requestId !== menuTab.requestId)
              .map((tab) => tab.requestId)
          );
        },
      },
      {
        id: "close-all",
        label: "Close all tabs",
        onSelect: () => attemptCloseMany(tabs.map((tab) => tab.requestId)),
      },
    ];
  };

  return (
    <div className="flex h-[43px] shrink-0 items-stretch border-b border-[var(--border-default)] bg-[var(--bg-app)] px-3">
      <div
        ref={scrollerRef}
        className="no-scrollbar flex min-w-0 flex-1 items-stretch overflow-x-auto"
        role="tablist"
        aria-label="Open requests"
      >
        {tabs.map((tab) => {
          const active = activeTab?.requestId === tab.requestId;
          const dirty = dirtyTabIds.has(tab.requestId);
          return (
            <div
              key={tab.requestId}
              className={cx(
                "group relative flex max-w-[230px] min-w-[118px] shrink-0 items-center gap-1.5 border-b-2 border-transparent px-[11px] transition-colors",
                active
                  ? "border-[var(--accent)] bg-[linear-gradient(180deg,transparent_70%,color-mix(in_srgb,var(--accent)_5%,transparent))] text-[var(--text-primary)]"
                  : "text-[var(--text-muted)] hover:text-[var(--text-primary)]"
              )}
            >
              <button
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => selectTab(tab.requestId)}
                onAuxClick={(event) => {
                  if (event.button === 1) attemptClose(tab.requestId);
                }}
                onContextMenu={(event) => {
                  event.preventDefault();
                  setMenu({
                    x: event.clientX,
                    y: event.clientY,
                    requestId: tab.requestId,
                  });
                }}
                className="flex min-w-0 flex-1 items-center gap-[7px] py-2 text-left"
              >
                <span
                  className="method-mark shrink-0"
                  style={{ color: METHOD_VAR[tab.draft.method] }}
                >
                  {tab.draft.method}
                </span>
                <span className="truncate text-[10.5px]">{tab.draft.name}</span>
                {dirty && (
                  <span
                    className="h-1.5 w-1.5 shrink-0 rounded-full bg-[var(--accent)]"
                    data-tip="Unsaved changes"
                  />
                )}
              </button>
              <button
                type="button"
                onClick={() => attemptClose(tab.requestId)}
                className={cx(
                  "flex h-5 w-5 shrink-0 items-center justify-center rounded-[3px] transition-all hover:bg-[var(--bg-elevated)] hover:text-[var(--text-primary)]",
                  active || dirty
                    ? "opacity-70"
                    : "opacity-0 group-hover:opacity-70"
                )}
                aria-label={`Close ${tab.draft.name}`}
              >
                <X size={11} />
              </button>
            </div>
          );
        })}
      </div>

      <div className="flex shrink-0 items-center gap-0.5 pl-1.5">
        <button
          type="button"
          onClick={() => createRequest(activeTab?.collectionId)}
          className="flex h-6 w-6 items-center justify-center rounded-[3px] text-[var(--text-faint)] transition-colors hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)]"
          aria-label="New request"
          data-tip="New request"
          data-tip-pos="bottom"
        >
          <Plus size={13} />
        </button>
        <button
          type="button"
          disabled={!activeTab}
          onClick={(event) => {
            if (!activeTab) return;
            const rect = event.currentTarget.getBoundingClientRect();
            setMenu({
              x: rect.right - 190,
              y: rect.bottom + 4,
              requestId: activeTab.requestId,
            });
          }}
          className="flex h-6 w-6 items-center justify-center rounded-[3px] text-[var(--text-faint)] transition-colors hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)] disabled:opacity-40"
          aria-label="Tab actions"
        >
          <MoreHorizontal size={14} />
        </button>
      </div>

      <ContextMenu
        open={menu !== null}
        x={menu?.x ?? 0}
        y={menu?.y ?? 0}
        items={menuItems()}
        onClose={() => setMenu(null)}
        header={menuTab?.draft.name}
      />

      <ConfirmDialog
        open={pendingClose !== null}
        onClose={() => setPendingClose(null)}
        title="Discard unsaved changes?"
        description={`${pendingClose?.label ?? "This request"} has changes that were never saved to “${
          pendingCollection?.name ?? "the collection"
        }”. Closing discards them.`}
        confirmLabel="Discard & close"
        cancelLabel="Keep editing"
        tone="danger"
        onConfirm={() => {
          if (pendingClose) closeTabs(pendingClose.ids, true);
          setPendingClose(null);
        }}
      />
    </div>
  );
}
