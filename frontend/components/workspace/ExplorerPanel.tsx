"use client";

import { ReactNode, useMemo, useState } from "react";
import {
  ChevronDown,
  ChevronRight,
  Download,
  Folder,
  FolderOpen,
  FolderPlus,
  Copy,
  MoreHorizontal,
  Pencil,
  Plus,
  Search,
  Trash2,
  X,
} from "lucide-react";
import {
  ApiRequestItem,
  CollectionItem,
  FolderItem,
} from "@/types/relay";
import { METHOD_VAR } from "@/lib/constants";
import { useWorkspace } from "@/lib/workspace-store";
import { IconButton } from "@/components/ui/IconButton";
import { ContextMenu, MenuItem } from "@/components/ui/ContextMenu";
import { ConfirmDialog, PromptDialog } from "@/components/ui/Dialogs";
import { cx } from "@/lib/cx";

type MenuState =
  | { x: number; y: number; kind: "collection"; collection: CollectionItem }
  | {
      x: number;
      y: number;
      kind: "folder";
      collection: CollectionItem;
      folder: FolderItem;
    }
  | {
      x: number;
      y: number;
      kind: "request";
      collection: CollectionItem;
      request: ApiRequestItem;
    }
  | null;

type PromptState =
  | { kind: "new-collection" }
  | { kind: "rename-collection"; collection: CollectionItem }
  | {
      kind: "new-folder";
      collection: CollectionItem;
      parentId: string | null;
    }
  | { kind: "rename-folder"; collection: CollectionItem; folder: FolderItem }
  | null;

type ConfirmState =
  | { kind: "delete-collection"; collection: CollectionItem }
  | {
      kind: "delete-folder";
      collection: CollectionItem;
      folder: FolderItem;
    }
  | { kind: "delete-request"; collection: CollectionItem; request: ApiRequestItem }
  | null;

export function ExplorerPanel({ onNavigate }: { onNavigate?: () => void }) {
  const {
    collections,
    activeTab,
    dirtyTabIds,
    openRequest,
    createRequest,
    createCollection,
    updateCollection,
    deleteCollection,
    duplicateRequest,
    deleteRequest,
    moveRequest,
    createFolder,
    renameFolder,
    deleteFolder,
    toggleFolder,
    openExport,
    notify,
  } = useWorkspace();

  const [query, setQuery] = useState("");
  const [menu, setMenu] = useState<MenuState>(null);
  const [prompt, setPrompt] = useState<PromptState>(null);
  const [confirm, setConfirm] = useState<ConfirmState>(null);
  const [dragging, setDragging] = useState<{
    requestId: string;
    collectionId: string;
  } | null>(null);
  const [dropTarget, setDropTarget] = useState<string | null>(null);

  const filtered = useMemo(() => {
    const needle = query.trim().toLowerCase();
    if (!needle) return collections;
    return collections
      .map((collection) => {
        const collectionMatch = collection.name.toLowerCase().includes(needle);
        const requests = collection.requests.filter(
          (request) =>
            request.name.toLowerCase().includes(needle) ||
            request.url.toLowerCase().includes(needle) ||
            request.method.toLowerCase().includes(needle)
        );
        return {
          ...collection,
          open: true,
          folders: [],
          requests: collectionMatch ? collection.requests : requests,
          _match: collectionMatch || requests.length > 0,
        };
      })
      .filter((collection) => collection._match);
  }, [collections, query]);

  const totalRequests = collections.reduce(
    (sum, collection) => sum + collection.requests.length,
    0
  );

  const storageBytes = useMemo(() => {
    let bytes = 0;
    try {
      for (let i = 0; i < localStorage.length; i += 1) {
        const key = localStorage.key(i);
        if (key && key.startsWith("relay.")) {
          bytes += (key.length + (localStorage.getItem(key)?.length ?? 0)) * 2;
        }
      }
    } catch {
      bytes = 0;
    }
    return bytes;
  }, [collections]);

  const storagePct = Math.min(
    100,
    Math.round((storageBytes / 5242880) * 1000) / 10
  );
  const formatBytes = (value: number) =>
    value < 1024
      ? `${value} B`
      : value < 1024 * 1024
      ? `${(value / 1024).toFixed(1)} KB`
      : `${(value / (1024 * 1024)).toFixed(1)} MB`;

  const activeCollectionId = activeTab?.collectionId;

  const menuItems = (): MenuItem[] => {
    if (!menu) return [];
    if (menu.kind === "collection") {
      return [
        {
          id: "new-request",
          label: "New request",
          icon: <Plus size={13} />,
          onSelect: () => createRequest(menu.collection.id),
        },
        {
          id: "new-folder",
          label: "New folder",
          icon: <FolderPlus size={12} />,
          onSelect: () =>
            setPrompt({
              kind: "new-folder",
              collection: menu.collection,
              parentId: null,
            }),
        },
        {
          id: "rename",
          label: "Rename collection",
          icon: <Pencil size={12} />,
          onSelect: () => setPrompt({ kind: "rename-collection", collection: menu.collection }),
        },
        {
          id: "export",
          label: "Export collection",
          icon: <Download size={12} />,
          hint: "v2.1",
          onSelect: () => openExport(menu.collection.id),
        },
        { id: "sep", label: "", separator: true },
        {
          id: "delete",
          label: "Delete collection",
          icon: <Trash2 size={12} />,
          danger: true,
          onSelect: () => setConfirm({ kind: "delete-collection", collection: menu.collection }),
        },
      ];
    }
    if (menu.kind === "folder") {
      return [
        {
          id: "new-request",
          label: "New request here",
          icon: <Plus size={13} />,
          onSelect: () => {
            createRequest(menu.collection.id, menu.folder.id);
            if (!menu.folder.open) {
              toggleFolder(menu.collection.id, menu.folder.id);
            }
          },
        },
        {
          id: "new-subfolder",
          label: "New subfolder",
          icon: <FolderPlus size={12} />,
          onSelect: () =>
            setPrompt({
              kind: "new-folder",
              collection: menu.collection,
              parentId: menu.folder.id,
            }),
        },
        {
          id: "rename",
          label: "Rename folder",
          icon: <Pencil size={12} />,
          onSelect: () =>
            setPrompt({
              kind: "rename-folder",
              collection: menu.collection,
              folder: menu.folder,
            }),
        },
        { id: "sep", label: "", separator: true },
        {
          id: "delete",
          label: "Delete folder",
          icon: <Trash2 size={12} />,
          danger: true,
          onSelect: () =>
            setConfirm({
              kind: "delete-folder",
              collection: menu.collection,
              folder: menu.folder,
            }),
        },
      ];
    }
    return [
      {
        id: "open",
        label: "Open request",
        icon: <ChevronRight size={13} />,
        hint: menu.request.method,
        onSelect: () => {
          openRequest(menu.collection.id, menu.request);
          onNavigate?.();
        },
      },
      {
        id: "duplicate",
        label: "Duplicate request",
        icon: <Copy size={12} />,
        onSelect: () => duplicateRequest(menu.collection.id, menu.request),
      },
      {
        id: "copy-url",
        label: "Copy URL",
        icon: <Copy size={12} />,
        onSelect: () => {
          navigator.clipboard?.writeText(menu.request.url);
          notify("info", "Request URL copied");
        },
      },
      {
        id: "export",
        label: "Export collection",
        icon: <Download size={12} />,
        onSelect: () => openExport(menu.collection.id),
      },
      { id: "sep", label: "", separator: true },
      {
        id: "delete",
        label: "Delete request",
        icon: <Trash2 size={12} />,
        danger: true,
        onSelect: () =>
          setConfirm({
            kind: "delete-request",
            collection: menu.collection,
            request: menu.request,
          }),
      },
    ];
  };

  const renderRequest = (
    collection: CollectionItem,
    request: ApiRequestItem
  ) => {
    const active = activeTab?.requestId === request.id;
    const dirty = dirtyTabIds.has(request.id);
    return (
      <div
        key={request.id}
        draggable
        onDragStart={() => {
          setDragging({
            requestId: request.id,
            collectionId: collection.id,
          });
        }}
        onDragEnd={() => {
          setDragging(null);
          setDropTarget(null);
        }}
        className={cx(
          "group/request flex min-h-[30px] items-center rounded-[4px] pr-0.5 transition-colors",
          active
            ? "bg-[color-mix(in_srgb,var(--accent)_15%,var(--bg-surface))] shadow-[inset_2px_0_var(--accent)]"
            : "hover:bg-[var(--bg-soft)]"
        )}
      >
        <button
          type="button"
          onClick={() => {
            openRequest(collection.id, request);
            onNavigate?.();
          }}
          onDoubleClick={() => openRequest(collection.id, request)}
          className="flex min-w-0 flex-1 items-center gap-2 py-[6px] pl-2 text-left"
        >
          <span
            className="method-mark shrink-0"
            style={{ color: METHOD_VAR[request.method] }}
          >
            {request.method}
          </span>
          <span
            className={cx(
              "truncate text-[11px]",
              active
                ? "text-[var(--text-primary)]"
                : "text-[var(--text-muted)] group-hover/request:text-[var(--text-primary)]"
            )}
          >
            {request.name}
          </span>
          {dirty && (
            <span
              className="ml-auto h-1.5 w-1.5 shrink-0 rounded-full bg-[var(--accent)]"
              data-tip="Unsaved draft"
            />
          )}
        </button>
        <button
          type="button"
          onClick={(event) => {
            const rect = event.currentTarget.getBoundingClientRect();
            setMenu({
              x: rect.right - 4,
              y: rect.bottom + 4,
              kind: "request",
              collection,
              request,
            });
          }}
          className={cx(
            "flex h-6 w-6 shrink-0 items-center justify-center rounded text-[var(--text-faint)] transition-opacity hover:bg-[var(--bg-elevated)] hover:text-[var(--text-primary)]",
            active ? "opacity-100" : "opacity-0 group-hover/request:opacity-100"
          )}
          aria-label={`Actions for ${request.name}`}
        >
          <MoreHorizontal size={12} />
        </button>
      </div>
    );
  };

  const renderFolder = (
    collection: CollectionItem,
    folder: FolderItem,
    depth: number
  ): ReactNode => {
    const folders = collection.folders ?? [];
    const childFolders = folders.filter((item) => item.parentId === folder.id);
    const folderRequests = collection.requests.filter(
      (request) => request.folderId === folder.id
    );
    const isDropTarget = dropTarget === `folder:${folder.id}`;

    return (
      <div key={folder.id} style={{ marginLeft: depth > 0 ? 8 : 0 }}>
        <div
          className={cx(
            "group/folder flex min-h-[28px] items-center gap-1 rounded-[4px] px-1 transition-colors",
            isDropTarget && "ring-1 ring-[var(--border-accent)]"
          )}
          onDragOver={(event) => {
            if (!dragging) return;
            event.preventDefault();
            event.stopPropagation();
            setDropTarget(`folder:${folder.id}`);
          }}
          onDragLeave={() => setDropTarget(null)}
          onDrop={(event) => {
            event.preventDefault();
            event.stopPropagation();
            if (dragging) {
              moveRequest(
                dragging.collectionId,
                collection.id,
                dragging.requestId,
                folder.id
              );
              if (!folder.open) toggleFolder(collection.id, folder.id);
            }
            setDragging(null);
            setDropTarget(null);
          }}
        >
          <button
            type="button"
            onClick={() => toggleFolder(collection.id, folder.id)}
            className="flex h-[24px] w-[16px] shrink-0 items-center justify-center text-[var(--text-faint)] hover:text-[var(--text-secondary)]"
            aria-label={folder.open ? "Collapse folder" : "Expand folder"}
          >
            {folder.open ? (
              <ChevronDown size={11} />
            ) : (
              <ChevronRight size={11} />
            )}
          </button>
          <button
            type="button"
            onClick={() => toggleFolder(collection.id, folder.id)}
            className="flex min-w-0 flex-1 items-center gap-[6px] py-1 text-left"
          >
            {folder.open ? (
              <FolderOpen
                size={13}
                strokeWidth={1.6}
                className="shrink-0 text-[var(--text-faint)]"
              />
            ) : (
              <Folder
                size={13}
                strokeWidth={1.6}
                className="shrink-0 text-[var(--text-faint)]"
              />
            )}
            <span className="min-w-0 flex-1 truncate text-[10.5px] font-medium text-[var(--text-secondary)]">
              {folder.name}
            </span>
            <span className="shrink-0 font-mono text-[9px] text-[var(--text-faint)]">
              {folderRequests.length}
            </span>
          </button>
          <button
            type="button"
            onClick={(event) => {
              const rect = event.currentTarget.getBoundingClientRect();
              setMenu({
                x: rect.right - 4,
                y: rect.bottom + 4,
                kind: "folder",
                collection,
                folder,
              });
            }}
            className="flex h-5 w-5 shrink-0 items-center justify-center rounded text-[var(--text-faint)] transition-opacity hover:bg-[var(--bg-elevated)] hover:text-[var(--text-primary)] opacity-0 group-hover/folder:opacity-100 focus:opacity-100"
            aria-label={`Actions for ${folder.name}`}
          >
            <MoreHorizontal size={11} />
          </button>
        </div>

        {folder.open && (
          <div className="ml-[13px] border-l border-[var(--border-subtle)] pl-1.5">
            {childFolders.map((child) =>
              renderFolder(collection, child, depth + 1)
            )}
            {folderRequests.map((request) =>
              renderRequest(collection, request)
            )}
            {childFolders.length === 0 && folderRequests.length === 0 && (
              <button
                type="button"
                onClick={() => createRequest(collection.id, folder.id)}
                className="flex w-full items-center gap-1.5 rounded-[3px] px-2 py-1 text-[10.5px] text-[var(--text-faint)] transition-colors hover:bg-[var(--bg-hover)] hover:text-[var(--accent-ink)]"
              >
                <Plus size={10} />
                Add request
              </button>
            )}
          </div>
        )}
      </div>
    );
  };

  return (
    <aside className="flex h-full w-[236px] shrink-0 flex-col border-r border-[var(--border-subtle)] bg-[var(--bg-secondary)]">
      <div className="flex shrink-0 items-center justify-between border-b border-[var(--border-default)] px-3.5 py-3.5">
        <h2 className="font-display text-[14px] font-bold leading-none tracking-[-0.025em] text-[var(--text-primary)]">
          Collections
        </h2>
        <div className="flex items-center gap-0.5">
          <IconButton
            label="New collection"
            size={26}
            onClick={() => setPrompt({ kind: "new-collection" })}
          >
            <FolderPlus size={14} />
          </IconButton>
          <IconButton
            label="New request"
            size={26}
            onClick={() => createRequest(activeCollectionId)}
          >
            <Plus size={14} />
          </IconButton>
        </div>
      </div>

      <div className="shrink-0 px-3 pb-3 pt-3">
        <div className="flex h-[33px] items-center gap-[7px] rounded-[5px] border border-[var(--border-default)] bg-[var(--bg-app)] px-2 transition-colors focus-within:border-[var(--border-accent)]">
          <Search size={13} className="shrink-0 text-[var(--text-muted)]" />
          <input
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Filter collections…"
            className="w-full min-w-0 bg-transparent text-[11px] text-[var(--text-primary)] outline-none placeholder:text-[var(--text-faint)]"
            aria-label="Filter collections"
          />
          {query ? (
            <button
              type="button"
              onClick={() => setQuery("")}
              className="text-[var(--text-faint)] hover:text-[var(--text-primary)]"
              aria-label="Clear filter"
            >
              <X size={11} />
            </button>
          ) : (
            <kbd className="kbd !h-[16px] !min-w-[16px] !text-[9px]">/</kbd>
          )}
        </div>
      </div>

      <div className="flex-1 overflow-y-auto px-[9px] pb-3 pt-1">
        {filtered.length === 0 ? (
          <div className="px-2 py-8 text-center">
            <p className="text-[12px] text-[var(--text-muted)]">
              {query
                ? `No requests match “${query}”.`
                : "No collections yet."}
            </p>
            {!query && (
              <button
                type="button"
                onClick={() => setPrompt({ kind: "new-collection" })}
                className="mt-2.5 text-[11.5px] font-medium text-[var(--accent-ink)] hover:underline"
              >
                Create your first collection
              </button>
            )}
          </div>
        ) : (
          <div className="space-y-1">
            {filtered.map((collection) => {
              const isDropTarget =
                dropTarget === collection.id &&
                dragging !== null &&
                dragging.collectionId !== collection.id;
              const folders = collection.folders ?? [];
              const topFolders = folders.filter((folder) => !folder.parentId);
              const rootRequests = collection.requests.filter(
                (request) => !request.folderId
              );
              const isEmpty =
                collection.requests.length === 0 && folders.length === 0;
              return (
                <div
                  key={collection.id}
                  className={cx(
                    "rounded-[4px] transition-shadow",
                    isDropTarget && "ring-1 ring-[var(--border-accent)]"
                  )}
                  onDragOver={(event) => {
                    if (!dragging) return;
                    event.preventDefault();
                    setDropTarget(collection.id);
                  }}
                  onDragLeave={() => setDropTarget(null)}
                  onDrop={(event) => {
                    event.preventDefault();
                    if (dragging) {
                      moveRequest(
                        dragging.collectionId,
                        collection.id,
                        dragging.requestId
                      );
                    }
                    setDragging(null);
                    setDropTarget(null);
                  }}
                >
                  <div
                    className={cx(
                      "group flex min-h-[32px] items-center gap-[7px] rounded-[4px] px-[7px] transition-colors",
                      activeCollectionId === collection.id && "bg-[var(--bg-hover)]"
                    )}
                  >
                    <button
                      type="button"
                      onClick={() =>
                        updateCollection(collection.id, {
                          open: !collection.open,
                        })
                      }
                      className="flex h-[28px] w-[18px] shrink-0 items-center justify-center text-[var(--text-faint)] hover:text-[var(--text-secondary)]"
                      aria-label={collection.open ? "Collapse" : "Expand"}
                    >
                      {collection.open ? (
                        <ChevronDown size={12} />
                      ) : (
                        <ChevronRight size={12} />
                      )}
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        updateCollection(collection.id, {
                          open: !collection.open,
                        })
                      }
                      className="flex min-w-0 flex-1 items-center gap-[7px] py-1.5 text-left"
                    >
                      {collection.open ? (
                        <FolderOpen
                          size={15}
                          strokeWidth={1.6}
                          className="shrink-0 text-[var(--text-muted)]"
                        />
                      ) : (
                        <Folder
                          size={15}
                          strokeWidth={1.6}
                          className="shrink-0 text-[var(--text-muted)]"
                        />
                      )}
                      <span className="min-w-0 flex-1 truncate text-[11px] font-semibold text-[var(--text-primary)]">
                        {collection.name}
                      </span>
                      <span className="shrink-0 font-mono text-[9px] text-[var(--text-faint)]">
                        {collection.requests.length}
                      </span>
                    </button>
                    <button
                      type="button"
                      onClick={(event) => {
                        const rect = event.currentTarget.getBoundingClientRect();
                        setMenu({
                          x: rect.right - 6,
                          y: rect.bottom + 4,
                          kind: "collection",
                          collection,
                        });
                      }}
                      className="flex h-6 w-6 shrink-0 items-center justify-center rounded text-[var(--text-faint)] opacity-0 transition-opacity hover:bg-[var(--bg-elevated)] hover:text-[var(--text-primary)] group-hover:opacity-100 focus:opacity-100"
                      aria-label={`Actions for ${collection.name}`}
                    >
                      <MoreHorizontal size={13} />
                    </button>
                  </div>

                  {collection.open && (
                    <div className="ml-[15px] border-l border-[var(--border-subtle)] pb-0.5 pl-2">
                      {collection.description && !query && (
                        <p className="line-clamp-2 px-2 pb-1.5 pt-0.5 text-[10.5px] leading-[1.5] text-[var(--text-faint)]">
                          {collection.description}
                        </p>
                      )}
                      {topFolders.map((folder) =>
                        renderFolder(collection, folder, 0)
                      )}
                      {rootRequests.map((request) =>
                        renderRequest(collection, request)
                      )}
                      {isEmpty ? (
                        <button
                          type="button"
                          onClick={() => createRequest(collection.id)}
                          className="flex w-full items-center gap-1.5 rounded-[3px] px-2 py-1.5 text-[11px] text-[var(--text-faint)] transition-colors hover:bg-[var(--bg-hover)] hover:text-[var(--accent-ink)]"
                        >
                          <Plus size={10} />
                          Add request
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() => createRequest(collection.id)}
                          className="mt-0.5 flex w-full items-center gap-1.5 rounded-[3px] px-2 py-1 text-[10.5px] text-[var(--text-faint)] transition-colors hover:bg-[var(--bg-hover)] hover:text-[var(--accent-ink)]"
                        >
                          <Plus size={10} />
                          Add request
                        </button>
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>

      <div className="shrink-0 px-2.5 pb-3 pt-2">
        <div className="rounded-[5px] border border-[var(--border-default)] bg-[var(--bg-elevated)] px-[10px] pb-[10px] pt-[11px]">
          <div className="flex items-center justify-between text-[10px] text-[var(--text-muted)]">
            <span>Storage used</span>
            <strong className="font-mono text-[10px] font-semibold text-[var(--accent-ink)]">
              {storagePct}%
            </strong>
          </div>
          <div className="mt-1.5 font-mono text-[12px] text-[var(--text-primary)]">
            {formatBytes(storageBytes)}{" "}
            <span className="text-[9px] text-[var(--text-muted)]">
              / 5 MB browser storage
            </span>
          </div>
          <div className="mt-2 h-1 overflow-hidden rounded-[5px] bg-[var(--bg-soft)]">
            <span
              className="block h-full rounded-[5px] bg-[var(--accent)] transition-all duration-300"
              style={{ width: `${Math.max(2, storagePct)}%` }}
            />
          </div>
          <p className="mt-[7px] text-[9px] text-[var(--text-faint)]">
            {totalRequests} requests · {collections.length} collections
          </p>
        </div>
        <button
          type="button"
          onClick={() => setPrompt({ kind: "new-collection" })}
          className="mt-2.5 flex w-full items-center justify-between rounded-[4px] border border-dashed border-[var(--border-default)] px-2.5 py-2 text-[11.5px] text-[var(--text-muted)] transition-colors hover:border-[var(--border-accent)] hover:bg-[var(--bg-active)] hover:text-[var(--accent-ink)]"
        >
          <span className="flex items-center gap-2">
            <FolderPlus size={13} />
            New collection
          </span>
          <Plus size={11} className="opacity-60" />
        </button>
      </div>

      <ContextMenu
        open={menu !== null}
        x={menu?.x ?? 0}
        y={menu?.y ?? 0}
        items={menuItems()}
        onClose={() => setMenu(null)}
        header={
          menu?.kind === "collection"
            ? menu.collection.name
            : menu?.kind === "folder"
            ? menu.folder.name
            : menu?.request.name
        }
      />

      <PromptDialog
        open={prompt?.kind === "new-collection"}
        onClose={() => setPrompt(null)}
        title="New collection"
        description="Collections group related requests. They are stored locally and can be exported as Postman v2.1."
        label="Collection name"
        placeholder="e.g. Billing & Invoices"
        optionalLabel="Description"
        optionalPlaceholder="What belongs in this collection?"
        confirmLabel="Create collection"
        onSubmit={(name, description) => {
          const id = createCollection(name, description);
          updateCollection(id, { open: true });
        }}
      />

      <PromptDialog
        open={prompt?.kind === "rename-collection"}
        onClose={() => setPrompt(null)}
        title="Rename collection"
        label="Collection name"
        initialValue={
          prompt?.kind === "rename-collection" ? prompt.collection.name : ""
        }
        confirmLabel="Save name"
        onSubmit={(name) => {
          if (prompt?.kind === "rename-collection") {
            updateCollection(prompt.collection.id, { name });
            notify("success", "Collection renamed");
          }
        }}
      />

      <PromptDialog
        open={prompt?.kind === "new-folder"}
        onClose={() => setPrompt(null)}
        title="New folder"
        description="Folders nest inside a collection and can contain requests or further subfolders."
        label="Folder name"
        placeholder="e.g. v1 · Auth"
        confirmLabel="Create folder"
        onSubmit={(name) => {
          if (prompt?.kind === "new-folder") {
            const id = createFolder(
              prompt.collection.id,
              name,
              prompt.parentId
            );
            if (prompt.parentId) {
              const parent = prompt.collection.folders?.find(
                (folder) => folder.id === prompt.parentId
              );
              if (parent && !parent.open) {
                toggleFolder(prompt.collection.id, parent.id);
              }
            }
            return id;
          }
        }}
      />

      <PromptDialog
        open={prompt?.kind === "rename-folder"}
        onClose={() => setPrompt(null)}
        title="Rename folder"
        label="Folder name"
        initialValue={
          prompt?.kind === "rename-folder" ? prompt.folder.name : ""
        }
        confirmLabel="Save name"
        onSubmit={(name) => {
          if (prompt?.kind === "rename-folder") {
            renameFolder(prompt.collection.id, prompt.folder.id, name);
            notify("success", "Folder renamed");
          }
        }}
      />

      <ConfirmDialog
        open={confirm?.kind === "delete-collection"}
        onClose={() => setConfirm(null)}
        title="Delete collection?"
        description={
          confirm?.kind === "delete-collection"
            ? `“${confirm.collection.name}” and its ${confirm.collection.requests.length} request(s) will be removed from this workspace. This cannot be undone.`
            : ""
        }
        confirmLabel="Delete collection"
        tone="danger"
        onConfirm={() => {
          if (confirm?.kind === "delete-collection") {
            deleteCollection(confirm.collection.id);
          }
        }}
      />

      <ConfirmDialog
        open={confirm?.kind === "delete-folder"}
        onClose={() => setConfirm(null)}
        title="Delete folder?"
        description={
          confirm?.kind === "delete-folder"
            ? `“${confirm.folder.name}” and any subfolders will be removed. Requests inside move back to the collection root.`
            : ""
        }
        confirmLabel="Delete folder"
        tone="danger"
        onConfirm={() => {
          if (confirm?.kind === "delete-folder") {
            deleteFolder(confirm.collection.id, confirm.folder.id);
          }
        }}
      />

      <ConfirmDialog
        open={confirm?.kind === "delete-request"}
        onClose={() => setConfirm(null)}
        title="Delete request?"
        description={
          confirm?.kind === "delete-request"
            ? `“${confirm.request.name}” will be removed from “${confirm.collection.name}”. Open tabs for this request will also close.`
            : ""
        }
        confirmLabel="Delete request"
        tone="danger"
        onConfirm={() => {
          if (confirm?.kind === "delete-request") {
            deleteRequest(confirm.collection.id, confirm.request.id);
          }
        }}
      />
    </aside>
  );
}
