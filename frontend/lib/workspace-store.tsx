"use client";

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import {
  ApiRequestItem,
  ApiResponseState,
  CollectionItem,
  Environment,
  FolderItem,
  HistoryEntry,
  Method,
  MockEndpoint,
  MockRule,
  RequestAuth,
  RequestTab,
  Session,
  Theme,
  WebhookEvent,
  WorkspaceSettings,
  WorkspaceSummary,
} from "@/types/relay";
import {
  API_BASE_URL,
  DEFAULT_MOCK_RULE,
  INITIAL_COLLECTIONS,
  INITIAL_ENVIRONMENTS,
  INITIAL_WEBHOOKS,
  LOCAL_WORKSPACE_ID,
  MOCK_ENDPOINT_ID,
  STORAGE_KEYS,
} from "@/lib/constants";
import { clone, readStorage, removeStorage, writeStorage } from "@/lib/storage";
import {
  byteLength,
  resolveTemplate,
  unresolvedVariables,
} from "@/lib/interpolation";
import {
  ApiError,
  createMockEndpoint,
  createWorkspace as createWorkspaceRemote,
  deleteMockEndpoint,
  deleteWorkspace as deleteWorkspaceRemote,
  fireMockWebhook,
  getWorkspace,
  listMockEndpoints,
  listWorkspaces,
  loginRequest,
  sendProxyRequest,
  setAuthToken,
  signupRequest,
  updateMockEndpoint,
  updateWorkspace as updateWorkspaceRemote,
} from "@/lib/api";

export type ToastKind = "success" | "error" | "info";
export interface ToastMessage {
  id: string;
  type: ToastKind;
  message: string;
}

export type SseStatus = "connecting" | "live" | "reconnecting" | "offline";

interface WorkspaceContextValue {
  hydrated: boolean;
  session: Session | null;
  login: (email: string, password: string) => Promise<void>;
  signup: (name: string, email: string, password: string) => Promise<void>;
  loginLocal: () => void;
  logout: () => void;

  workspaces: WorkspaceSummary[];
  activeWorkspaceId: string | null;
  activeWorkspaceName: string;
  workspacePersistence: "local" | "loading" | "saving" | "saved" | "error";
  createWorkspace: (name: string) => Promise<void>;
  switchWorkspace: (id: string) => Promise<void>;
  renameWorkspace: (name: string) => Promise<void>;
  deleteWorkspace: (id: string) => Promise<void>;

  collections: CollectionItem[];
  environments: Environment[];
  activeEnv: Environment | undefined;
  activeEnvId: string;
  setActiveEnvId: (id: string) => void;

  tabs: RequestTab[];
  activeTab: RequestTab | undefined;
  activeRequest: ApiRequestItem | undefined;
  activeResponse: ApiResponseState | undefined;
  activeLoading: boolean;
  activeDirty: boolean;
  dirtyTabIds: Set<string>;
  openRequest: (collectionId: string, request: ApiRequestItem) => void;
  selectTab: (requestId: string) => void;
  closeTab: (requestId: string, force?: boolean) => boolean;
  closeTabs: (requestIds: string[], force?: boolean) => boolean;
  updateDraft: (patch: Partial<ApiRequestItem>) => void;
  saveActive: () => void;
  saveTab: (requestId: string) => void;
  sendActive: () => Promise<void>;
  createRequest: (collectionId?: string, folderId?: string | null) => void;

  createCollection: (name: string, description?: string) => string;
  updateCollection: (id: string, patch: Partial<CollectionItem>) => void;
  deleteCollection: (id: string) => void;
  duplicateRequest: (collectionId: string, request: ApiRequestItem) => void;
  deleteRequest: (collectionId: string, requestId: string) => void;
  moveRequest: (
    fromCollectionId: string,
    toCollectionId: string,
    requestId: string,
    toFolderId?: string | null
  ) => void;

  createFolder: (
    collectionId: string,
    name: string,
    parentId?: string | null
  ) => string;
  renameFolder: (collectionId: string, folderId: string, name: string) => void;
  deleteFolder: (collectionId: string, folderId: string) => void;
  toggleFolder: (collectionId: string, folderId: string) => void;

  createEnvironment: (name: string) => void;
  updateEnvironment: (
    id: string,
    updater: (env: Environment) => Environment
  ) => void;
  deleteEnvironment: (id: string) => void;

  settings: WorkspaceSettings;
  setTheme: (theme: Theme) => void;
  toggleTheme: () => void;
  setSplit: (split: number) => void;
  setExplorerOpen: (open: boolean) => void;
  setResponseView: (view: "pretty" | "raw") => void;
  setDensity: (density: WorkspaceSettings["density"]) => void;

  history: HistoryEntry[];
  clearHistory: () => void;
  replayHistory: (entry: HistoryEntry) => void;

  webhookEvents: WebhookEvent[];
  selectedEvent: WebhookEvent | null;
  selectEvent: (id: string) => void;
  clearEvents: () => void;
  simulateWebhook: () => Promise<void>;
  sseStatus: SseStatus;

  endpoints: MockEndpoint[];
  activeEndpoint: MockEndpoint | undefined;
  activeEndpointId: string;
  selectEndpoint: (endpointId: string) => void;
  createEndpoint: (name: string) => Promise<void>;
  saveEndpointRules: (endpointId: string, rules: MockRule[]) => Promise<void>;
  deleteEndpoint: (endpointId: string) => Promise<void>;

  toasts: ToastMessage[];
  notify: (type: ToastKind, message: string) => void;
  dismissToast: (id: string) => void;

  exportTarget: CollectionItem | null;
  openExport: (collectionId: string) => void;
  closeExport: () => void;

  importWorkspace: (payload: unknown) => boolean;

  focusUrlRequest: number;
  focusUrl: () => void;
}

const WorkspaceContext = createContext<WorkspaceContextValue | null>(null);

const DEFAULT_SETTINGS: WorkspaceSettings = {
  theme: "dark",
  split: 54,
  explorerOpen: true,
  responseView: "pretty",
  density: "comfortable",
};

export const EMPTY_AUTH: RequestAuth = {
  type: "none",
  token: "",
  username: "",
  password: "",
  key: "",
  value: "",
  addTo: "header",
};

const LOCAL_ENDPOINT: MockEndpoint = {
  id: "local-endpoint",
  endpointId: MOCK_ENDPOINT_ID,
  name: "Demo ingress",
  isDemo: true,
  rules: [{ ...DEFAULT_MOCK_RULE }],
};

function normalizeRequest(request: ApiRequestItem): ApiRequestItem {
  return {
    ...request,
    folderId: request.folderId ?? null,
    auth: request.auth ?? clone(EMPTY_AUTH),
    bodyType: request.bodyType ?? (request.body ? "json" : "none"),
  };
}

function normalizeCollection(collection: CollectionItem): CollectionItem {
  return {
    ...collection,
    open: Boolean(collection.open),
    folders: Array.isArray(collection.folders) ? collection.folders : [],
    requests: Array.isArray(collection.requests)
      ? collection.requests.map(normalizeRequest)
      : [],
  };
}

function normalizeCollections(
  collections: CollectionItem[] | undefined
): CollectionItem[] {
  return Array.isArray(collections) ? collections.map(normalizeCollection) : [];
}

function isTabForExistingRequest(
  tab: RequestTab,
  collections: CollectionItem[]
): boolean {
  return collections.some(
    (collection) =>
      collection.id === tab.collectionId &&
      collection.requests.some((request) => request.id === tab.requestId)
  );
}

function sameRequest(a: ApiRequestItem, b: ApiRequestItem): boolean {
  return (
    a.name === b.name &&
    a.method === b.method &&
    a.url === b.url &&
    a.body === b.body &&
    a.bodyType === b.bodyType &&
    a.description === b.description &&
    JSON.stringify(a.headers) === JSON.stringify(b.headers) &&
    JSON.stringify(a.auth ?? EMPTY_AUTH) === JSON.stringify(b.auth ?? EMPTY_AUTH)
  );
}

function findSavedRequest(
  collections: CollectionItem[],
  collectionId: string,
  requestId: string
): ApiRequestItem | undefined {
  return collections
    .find((collection) => collection.id === collectionId)
    ?.requests.find((request) => request.id === requestId);
}

function normalizeData(data: unknown): string {
  if (data === null || data === undefined) return "";
  if (typeof data === "string") return data;
  try {
    return JSON.stringify(data, null, 2);
  } catch {
    return String(data);
  }
}

function appendQuery(target: string, key: string, value: string): string {
  if (!key) return target;
  const pair = `${encodeURIComponent(key)}=${encodeURIComponent(value)}`;
  try {
    const url = new URL(target);
    url.searchParams.set(key, value);
    return url.toString();
  } catch {
    return `${target}${target.includes("?") ? "&" : "?"}${pair}`;
  }
}

export function WorkspaceProvider({ children }: { children: React.ReactNode }) {
  const [hydrated, setHydrated] = useState(false);
  const [session, setSession] = useState<Session | null>(null);
  const [workspaces, setWorkspaces] = useState<WorkspaceSummary[]>([]);
  const [activeWorkspaceId, setActiveWorkspaceId] = useState<string | null>(null);
  const [workspacePersistence, setWorkspacePersistence] = useState<
    "local" | "loading" | "saving" | "saved" | "error"
  >("local");
  const [collections, setCollections] =
    useState<CollectionItem[]>(INITIAL_COLLECTIONS);
  const [environments, setEnvironments] =
    useState<Environment[]>(INITIAL_ENVIRONMENTS);
  const [activeEnvId, setActiveEnvId] = useState<string>(
    INITIAL_ENVIRONMENTS[0].id
  );
  const [tabs, setTabs] = useState<RequestTab[]>([]);
  const [activeTabId, setActiveTabId] = useState<string | null>(null);
  const [settings, setSettings] = useState<WorkspaceSettings>(DEFAULT_SETTINGS);
  const [history, setHistory] = useState<HistoryEntry[]>([]);
  const [responses, setResponses] = useState<
    Record<string, ApiResponseState>
  >({});
  const [loadingId, setLoadingId] = useState<string | null>(null);
  const [webhookEvents, setWebhookEvents] =
    useState<WebhookEvent[]>(INITIAL_WEBHOOKS);
  const [selectedEventId, setSelectedEventId] = useState<string | null>(
    INITIAL_WEBHOOKS[0]?.id ?? null
  );
  const [sseStatus, setSseStatus] = useState<SseStatus>("connecting");
  const [endpoints, setEndpoints] = useState<MockEndpoint[]>([LOCAL_ENDPOINT]);
  const [activeEndpointId, setActiveEndpointId] = useState<string>(
    MOCK_ENDPOINT_ID
  );
  const [toasts, setToasts] = useState<ToastMessage[]>([]);
  const [exportId, setExportId] = useState<string | null>(null);
  const [focusUrlRequest, setFocusUrlRequest] = useState(0);
  const toastTimers = useRef<Record<string, ReturnType<typeof setTimeout>>>({});
  const workspaceSyncTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const skipWorkspaceSync = useRef(true);
  const loadedWorkspaceRef = useRef<string | null>(null);
  const collectionsRef = useRef(collections);
  const environmentsRef = useRef(environments);
  const activeEnvIdRef = useRef(activeEnvId);

  useEffect(() => {
    collectionsRef.current = collections;
  }, [collections]);
  useEffect(() => {
    environmentsRef.current = environments;
  }, [environments]);
  useEffect(() => {
    activeEnvIdRef.current = activeEnvId;
  }, [activeEnvId]);

  // Hydrate once. The server renders a neutral shell to avoid mismatches.
  useEffect(() => {
    const storedCollections = readStorage<CollectionItem[]>(
      STORAGE_KEYS.collections,
      INITIAL_COLLECTIONS
    );
    const storedEnvironments = readStorage<Environment[]>(
      STORAGE_KEYS.environments,
      INITIAL_ENVIRONMENTS
    );
    const storedSettings = readStorage<WorkspaceSettings>(
      STORAGE_KEYS.settings,
      DEFAULT_SETTINGS
    );
    const storedSession = readStorage<Session | null>(
      STORAGE_KEYS.session,
      null
    );
    const storedEnvId = readStorage<string>(
      STORAGE_KEYS.activeEnv,
      storedEnvironments[0]?.id ?? INITIAL_ENVIRONMENTS[0].id
    );
    const storedTabs = readStorage<RequestTab[]>(STORAGE_KEYS.tabs, []);
    const storedActiveTab = readStorage<string | null>(
      STORAGE_KEYS.activeTab,
      null
    );
    const storedHistory = readStorage<HistoryEntry[]>(STORAGE_KEYS.history, []);
    const storedWorkspaces = readStorage<WorkspaceSummary[]>(
      STORAGE_KEYS.workspaces,
      []
    );
    const storedActiveWorkspace = readStorage<string | null>(
      STORAGE_KEYS.activeWorkspace,
      null
    );
    const storedEndpoints = readStorage<MockEndpoint[]>(
      STORAGE_KEYS.endpoints,
      []
    );
    const storedActiveEndpoint = readStorage<string>(
      STORAGE_KEYS.activeEndpoint,
      MOCK_ENDPOINT_ID
    );

    const safeCollections =
      Array.isArray(storedCollections) && storedCollections.length > 0
        ? normalizeCollections(storedCollections)
        : INITIAL_COLLECTIONS;
    const safeEnvironments =
      Array.isArray(storedEnvironments) && storedEnvironments.length > 0
        ? storedEnvironments
        : INITIAL_ENVIRONMENTS;

    setCollections(safeCollections);
    setEnvironments(safeEnvironments);
    setSettings({ ...DEFAULT_SETTINGS, ...storedSettings });
    setSession(storedSession && storedSession.token ? storedSession : null);
    setActiveEnvId(
      safeEnvironments.some((env) => env.id === storedEnvId)
        ? storedEnvId
        : safeEnvironments[0].id
    );
    setHistory(Array.isArray(storedHistory) ? storedHistory : []);
    setWorkspaces(Array.isArray(storedWorkspaces) ? storedWorkspaces : []);
    setActiveWorkspaceId(storedActiveWorkspace);
    setEndpoints(
      Array.isArray(storedEndpoints) && storedEndpoints.length > 0
        ? storedEndpoints
        : [LOCAL_ENDPOINT]
    );
    setActiveEndpointId(
      storedEndpoints.some(
        (endpoint) => endpoint.endpointId === storedActiveEndpoint
      )
        ? storedActiveEndpoint
        : storedEndpoints[0]?.endpointId ?? MOCK_ENDPOINT_ID
    );

    const validTabs = (Array.isArray(storedTabs) ? storedTabs : []).filter(
      (tab) =>
        tab &&
        isTabForExistingRequest(tab, safeCollections) &&
        tab.draft?.url !== undefined
    );
    if (validTabs.length > 0) {
      setTabs(validTabs);
      setActiveTabId(
        validTabs.some((tab) => tab.requestId === storedActiveTab)
          ? storedActiveTab
          : validTabs[0].requestId
      );
    } else {
      const firstCollection = safeCollections[0];
      const firstRequest = firstCollection?.requests[0];
      if (firstRequest) {
        const tab: RequestTab = {
          requestId: firstRequest.id,
          collectionId: firstCollection.id,
          draft: clone(firstRequest),
          dirty: false,
          openedAt: Date.now(),
        };
        setTabs([tab]);
        setActiveTabId(tab.requestId);
      } else {
        setTabs([]);
        setActiveTabId(null);
      }
    }
    setHydrated(true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Persist durable state.
  useEffect(() => {
    if (hydrated) writeStorage(STORAGE_KEYS.collections, collections);
  }, [hydrated, collections]);
  useEffect(() => {
    if (hydrated) writeStorage(STORAGE_KEYS.environments, environments);
  }, [hydrated, environments]);
  useEffect(() => {
    if (hydrated) writeStorage(STORAGE_KEYS.activeEnv, activeEnvId);
  }, [hydrated, activeEnvId]);
  useEffect(() => {
    if (hydrated) writeStorage(STORAGE_KEYS.tabs, tabs);
  }, [hydrated, tabs]);
  useEffect(() => {
    if (hydrated) writeStorage(STORAGE_KEYS.activeTab, activeTabId);
  }, [hydrated, activeTabId]);
  useEffect(() => {
    if (hydrated) writeStorage(STORAGE_KEYS.history, history.slice(0, 120));
  }, [hydrated, history]);
  useEffect(() => {
    if (hydrated) writeStorage(STORAGE_KEYS.settings, settings);
  }, [hydrated, settings]);
  useEffect(() => {
    if (!hydrated) return;
    if (session) writeStorage(STORAGE_KEYS.session, session);
    else removeStorage(STORAGE_KEYS.session);
  }, [hydrated, session]);

  useEffect(() => {
    if (hydrated) writeStorage(STORAGE_KEYS.workspaces, workspaces);
  }, [hydrated, workspaces]);
  useEffect(() => {
    if (hydrated) writeStorage(STORAGE_KEYS.activeWorkspace, activeWorkspaceId);
  }, [hydrated, activeWorkspaceId]);
  useEffect(() => {
    if (hydrated) writeStorage(STORAGE_KEYS.endpoints, endpoints);
  }, [hydrated, endpoints]);
  useEffect(() => {
    if (hydrated) writeStorage(STORAGE_KEYS.activeEndpoint, activeEndpointId);
  }, [hydrated, activeEndpointId]);

  useEffect(() => {
    if (!hydrated) return;
    setAuthToken(session?.token ?? null);
  }, [hydrated, session]);

  // Local/demo sessions keep a single browser-only workspace.
  useEffect(() => {
    if (!hydrated) return;
    if (!session || session.mode === "local") {
      setWorkspacePersistence("local");
      setWorkspaces([
        {
          id: LOCAL_WORKSPACE_ID,
          name: "Local workspace",
          description: "Browser-only workspace",
          isDefault: true,
        },
      ]);
      setActiveWorkspaceId(LOCAL_WORKSPACE_ID);
    }
  }, [hydrated, session]);

  useEffect(() => {
    if (typeof document === "undefined") return;
    document.documentElement.dataset.theme = settings.theme;
    document.documentElement.dataset.density = settings.density;
    document.documentElement.style.colorScheme = settings.theme;
  }, [settings.theme, settings.density]);

  const activeEnv = useMemo(
    () => environments.find((env) => env.id === activeEnvId) ?? environments[0],
    [environments, activeEnvId]
  );

  const activeWorkspaceName = useMemo(() => {
    const workspace = workspaces.find((item) => item.id === activeWorkspaceId);
    return workspace?.name ?? (session ? "My workspace" : "Local workspace");
  }, [workspaces, activeWorkspaceId, session]);

  const activeTab = useMemo(
    () => tabs.find((tab) => tab.requestId === activeTabId),
    [tabs, activeTabId]
  );

  const activeRequest = activeTab?.draft;
  const activeResponse = activeTab ? responses[activeTab.requestId] : undefined;
  const activeLoading = activeTab ? loadingId === activeTab.requestId : false;

  const activeDirty = useMemo(() => {
    if (!activeTab) return false;
    const saved = findSavedRequest(
      collections,
      activeTab.collectionId,
      activeTab.requestId
    );
    if (!saved) return true;
    return !sameRequest(saved, activeTab.draft);
  }, [activeTab, collections]);

  const dirtyTabIds = useMemo(() => {
    const ids = new Set<string>();
    tabs.forEach((tab) => {
      const saved = findSavedRequest(
        collections,
        tab.collectionId,
        tab.requestId
      );
      if (!saved || !sameRequest(saved, tab.draft)) ids.add(tab.requestId);
    });
    return ids;
  }, [tabs, collections]);

  const notify = useCallback((type: ToastKind, message: string) => {
    const id = `toast-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    setToasts((prev) => [...prev.slice(-3), { id, type, message }]);
    toastTimers.current[id] = setTimeout(() => {
      setToasts((prev) => prev.filter((toast) => toast.id !== id));
      delete toastTimers.current[id];
    }, 4200);
  }, []);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((toast) => toast.id !== id));
    const timer = toastTimers.current[id];
    if (timer) clearTimeout(timer);
    delete toastTimers.current[id];
  }, []);

  const finishLogin = useCallback((next: Session, message?: string) => {
    setSession(next);
    if (message) notify("info", message);
  }, [notify]);

  const login = useCallback(
    async (email: string, password: string) => {
      try {
        const remote = await loginRequest(email.trim(), password);
        finishLogin(remote);
      } catch (error) {
        if (error instanceof ApiError && error.status) {
          throw new Error(error.message);
        }
        const name =
          email
            .split("@")[0]
            .replace(/[._-]+/g, " ")
            .replace(/\b\w/g, (char) => char.toUpperCase()) || "Operator";
        finishLogin(
          {
            token: `local-${Date.now()}`,
            user: { name, email: email.trim() || "operator@relay.local" },
            mode: "local",
          },
          "Auth service unavailable — session opened on the local node."
        );
      }
    },
    [finishLogin, notify]
  );

  const loginLocal = useCallback(() => {
    finishLogin(
      {
        token: `local-${Date.now()}`,
        user: { name: "Demo Operator", email: "demo@relay.local" },
        mode: "local",
      },
      "Demo workspace unlocked"
    );
  }, [finishLogin, notify]);

  const logout = useCallback(() => {
    setSession(null);
    setResponses({});
    notify("info", "Operator signed out");
  }, [notify]);

  const signup = useCallback(
    async (name: string, email: string, password: string) => {
      try {
        const remote = await signupRequest(name.trim(), email.trim(), password);
        finishLogin(remote, "Account created — workspace mounted.");
      } catch (error) {
        throw new Error(
          error instanceof Error ? error.message : "Signup failed."
        );
      }
    },
    [finishLogin]
  );

  const applyWorkspace = useCallback((workspace: WorkspaceSummary) => {
    const nextCollections = Array.isArray(workspace.collections)
      ? normalizeCollections(workspace.collections)
      : INITIAL_COLLECTIONS;
    const nextEnvironments =
      workspace.environments && workspace.environments.length > 0
        ? workspace.environments
        : INITIAL_ENVIRONMENTS;

    setActiveWorkspaceId(workspace.id);
    setCollections(nextCollections);
    setEnvironments(nextEnvironments);
    setActiveEnvId(
      nextEnvironments.some((env) => env.id === workspace.activeEnvironmentId)
        ? (workspace.activeEnvironmentId as string)
        : nextEnvironments[0].id
    );
    setTabs([]);
    setActiveTabId(null);
    setResponses({});
    loadedWorkspaceRef.current = workspace.id;
    skipWorkspaceSync.current = true;
    setWorkspacePersistence("saved");
  }, []);

  // Pull persistent workspaces after a remote login/signup.
  useEffect(() => {
    if (!hydrated || !session || session.mode !== "remote") return;
    let cancelled = false;

    (async () => {
      setWorkspacePersistence("loading");
      try {
        let list = await listWorkspaces();
        if (!cancelled && list.length === 0) {
          const created = await createWorkspaceRemote({
            name: "My App",
            collections: collectionsRef.current,
            environments: environmentsRef.current,
            activeEnvironmentId: activeEnvIdRef.current,
          });
          list = [created];
        }
        if (cancelled) return;

        setWorkspaces(list);
        const preferredId = readStorage<string | null>(
          STORAGE_KEYS.activeWorkspace,
          null
        );
        const chosen =
          (preferredId &&
            list.find((workspace) => workspace.id === preferredId)) ||
          list.find((workspace) => workspace.isDefault) ||
          list[0];
        applyWorkspace(chosen);
      } catch (error) {
        if (cancelled) return;
        setWorkspacePersistence("error");
        notify(
          "error",
          error instanceof Error
            ? `Workspace sync failed — ${error.message}`
            : "Workspace sync failed"
        );
      }
    })();

    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [hydrated, session?.token]);

  // Debounced snapshot sync: local state stays authoritative for editing, the
  // server keeps the durable copy.
  useEffect(() => {
    if (!hydrated || !session || session.mode !== "remote") return;
    if (!activeWorkspaceId) return;
    if (loadedWorkspaceRef.current !== activeWorkspaceId) return;
    if (skipWorkspaceSync.current) {
      skipWorkspaceSync.current = false;
      return;
    }

    if (workspaceSyncTimer.current) clearTimeout(workspaceSyncTimer.current);
    setWorkspacePersistence("saving");
    const targetId = activeWorkspaceId;
    const snapshot = {
      collections,
      environments,
      activeEnvironmentId: activeEnvId,
    };

    workspaceSyncTimer.current = setTimeout(async () => {
      try {
        const updated = await updateWorkspaceRemote(targetId, snapshot);
        setWorkspaces((prev) =>
          prev.map((workspace) =>
            workspace.id === targetId
              ? { ...workspace, ...updated }
              : workspace
          )
        );
        setWorkspacePersistence("saved");
      } catch {
        setWorkspacePersistence("error");
      }
    }, 900);

    return () => {
      if (workspaceSyncTimer.current) clearTimeout(workspaceSyncTimer.current);
    };
  }, [
    collections,
    environments,
    activeEnvId,
    hydrated,
    session,
    activeWorkspaceId,
  ]);

  const createWorkspace = useCallback(
    async (name: string) => {
      if (!session || session.mode !== "remote") {
        notify("info", "Sign in to keep multiple persistent workspaces");
        return;
      }
      try {
        const created = await createWorkspaceRemote({
          name: name.trim() || "New workspace",
          collections: INITIAL_COLLECTIONS,
          environments: INITIAL_ENVIRONMENTS,
          activeEnvironmentId: INITIAL_ENVIRONMENTS[0].id,
        });
        setWorkspaces((prev) => [created, ...prev]);
        applyWorkspace(created);
        notify("success", `Workspace “${created.name}” created`);
      } catch (error) {
        notify(
          "error",
          error instanceof Error ? error.message : "Could not create workspace"
        );
      }
    },
    [notify, session, applyWorkspace]
  );

  const switchWorkspace = useCallback(
    async (id: string) => {
      if (!session || session.mode !== "remote" || id === activeWorkspaceId) {
        return;
      }
      try {
        if (workspaceSyncTimer.current) clearTimeout(workspaceSyncTimer.current);
        if (activeWorkspaceId && loadedWorkspaceRef.current === activeWorkspaceId) {
          await updateWorkspaceRemote(activeWorkspaceId, {
            collections,
            environments,
            activeEnvironmentId: activeEnvId,
          });
        }
        const workspace = await getWorkspace(id);
        applyWorkspace(workspace);
        notify("info", `Switched to “${workspace.name}”`);
      } catch (error) {
        notify(
          "error",
          error instanceof Error ? error.message : "Could not switch workspace"
        );
      }
    },
    [
      session,
      activeWorkspaceId,
      collections,
      environments,
      activeEnvId,
      applyWorkspace,
      notify,
    ]
  );

  const renameWorkspace = useCallback(
    async (name: string) => {
      if (!activeWorkspaceId) return;
      if (!session || session.mode !== "remote") {
        notify("info", "Local workspace names are fixed");
        return;
      }
      try {
        const updated = await updateWorkspaceRemote(activeWorkspaceId, {
          name: name.trim() || "Workspace",
        });
        setWorkspaces((prev) =>
          prev.map((workspace) =>
            workspace.id === updated.id ? { ...workspace, ...updated } : workspace
          )
        );
        notify("success", "Workspace renamed");
      } catch (error) {
        notify(
          "error",
          error instanceof Error ? error.message : "Could not rename workspace"
        );
      }
    },
    [activeWorkspaceId, session, notify]
  );

  const deleteWorkspace = useCallback(
    async (id: string) => {
      if (!session || session.mode !== "remote") {
        notify("info", "Local workspaces cannot be deleted");
        return;
      }
      if (workspaces.length <= 1) {
        notify("error", "Keep at least one workspace");
        return;
      }
      try {
        await deleteWorkspaceRemote(id);
        const remaining = workspaces.filter((workspace) => workspace.id !== id);
        setWorkspaces(remaining);
        if (activeWorkspaceId === id) applyWorkspace(remaining[0]);
        notify("info", "Workspace deleted");
      } catch (error) {
        notify(
          "error",
          error instanceof Error ? error.message : "Could not delete workspace"
        );
      }
    },
    [session, workspaces, activeWorkspaceId, applyWorkspace, notify]
  );

  // ---------------------------------------------------------- mock endpoints

  const refreshEndpoints = useCallback(async () => {
    try {
      const list = await listMockEndpoints();
      const next = list.length > 0 ? list : [LOCAL_ENDPOINT];
      setEndpoints(next);
      setActiveEndpointId((prev) =>
        next.some((endpoint) => endpoint.endpointId === prev)
          ? prev
          : next.find((endpoint) => endpoint.isDemo)?.endpointId ??
            next[0].endpointId
      );
    } catch {
      setEndpoints([LOCAL_ENDPOINT]);
      setActiveEndpointId(MOCK_ENDPOINT_ID);
    }
  }, []);

  useEffect(() => {
    if (!hydrated || !session) return;
    void refreshEndpoints();
  }, [hydrated, session, refreshEndpoints]);

  const activeEndpoint = useMemo(
    () =>
      endpoints.find((endpoint) => endpoint.endpointId === activeEndpointId) ??
      endpoints[0],
    [endpoints, activeEndpointId]
  );

  const selectEndpoint = useCallback((endpointId: string) => {
    setActiveEndpointId(endpointId);
    setWebhookEvents([]);
    setSelectedEventId(null);
  }, []);

  const createEndpoint = useCallback(
    async (name: string) => {
      if (!session || session.mode !== "remote") {
        notify("info", "Sign in to generate persistent mock endpoints");
        return;
      }
      try {
        const created = await createMockEndpoint({
          name: name.trim() || "New ingress",
        });
        setEndpoints((prev) => [...prev, created]);
        setActiveEndpointId(created.endpointId);
        setWebhookEvents([]);
        setSelectedEventId(null);
        notify("success", `Mock endpoint ${created.endpointId} generated`);
      } catch (error) {
        notify(
          "error",
          error instanceof Error ? error.message : "Could not create endpoint"
        );
      }
    },
    [session, notify]
  );

  const saveEndpointRules = useCallback(
    async (endpointId: string, rules: MockRule[]) => {
      const updated = await updateMockEndpoint(endpointId, { rules });
      setEndpoints((prev) =>
        prev.map((endpoint) =>
          endpoint.endpointId === endpointId ? updated : endpoint
        )
      );
      notify("success", "Fault rules armed on the endpoint");
    },
    [notify]
  );

  const deleteEndpoint = useCallback(
    async (endpointId: string) => {
      if (endpoints.length <= 1) {
        notify("error", "Keep at least one mock endpoint");
        return;
      }
      try {
        await deleteMockEndpoint(endpointId);
        const remaining = endpoints.filter(
          (endpoint) => endpoint.endpointId !== endpointId
        );
        setEndpoints(remaining);
        if (activeEndpointId === endpointId) {
          setActiveEndpointId(remaining[0].endpointId);
        }
        notify("info", "Mock endpoint deleted");
      } catch (error) {
        notify(
          "error",
          error instanceof Error ? error.message : "Could not delete endpoint"
        );
      }
    },
    [endpoints, activeEndpointId, notify]
  );

  // Live webhook stream (SSE) — only while a session is open.
  useEffect(() => {
    if (!hydrated || !session) return;
    setSseStatus("connecting");
    const source = new EventSource(
      `${API_BASE_URL}/api/stream/${activeEndpointId}`
    );
    source.onopen = () => setSseStatus("live");
    source.onerror = () => setSseStatus("reconnecting");
    source.onmessage = (message) => {
      try {
        const parsed = JSON.parse(message.data) as {
          type?: string;
          event?: WebhookEvent;
        };
        if (parsed.type === "connected") {
          setSseStatus("live");
        }
        if (parsed.type === "request" && parsed.event) {
          const event = parsed.event;
          setWebhookEvents((prev) => [event, ...prev].slice(0, 200));
          setSelectedEventId((prev) => prev ?? event.id);
          setSseStatus("live");
        }
      } catch {
        // Ignore keepalive frames.
      }
    };
    return () => source.close();
  }, [hydrated, session, activeEndpointId]);

  const selectEvent = useCallback((id: string) => {
    setSelectedEventId(id);
  }, []);

  const selectedEvent = useMemo(
    () => webhookEvents.find((event) => event.id === selectedEventId) ?? null,
    [webhookEvents, selectedEventId]
  );

  const clearEvents = useCallback(() => {
    setWebhookEvents([]);
    setSelectedEventId(null);
    notify("info", "Cleared the webhook stream");
  }, [notify]);

  const simulateWebhook = useCallback(async () => {
    try {
      await fireMockWebhook(
        `${API_BASE_URL}/api/mock/${activeEndpointId}`,
        "relay-studio",
        {
          event: "order.paid",
          endpoint: activeEndpointId,
          order_id: `ord_${Math.floor(Math.random() * 90000 + 10000)}`,
          amount: 49900,
          currency: "INR",
        }
      );
      notify("success", "Simulated an incoming webhook");
    } catch {
      notify("error", "Mock endpoint unreachable — start the API server on :5000");
    }
  }, [activeEndpointId, notify]);

  const openRequest = useCallback(
    (collectionId: string, request: ApiRequestItem) => {
      setTabs((prev) => {
        const existing = prev.find((tab) => tab.requestId === request.id);
        if (existing) {
          return prev.map((tab) =>
            tab.requestId === request.id ? { ...tab, collectionId } : tab
          );
        }
        return [
          ...prev,
          {
            requestId: request.id,
            collectionId,
            draft: clone(request),
            dirty: false,
            openedAt: Date.now(),
          },
        ];
      });
      setActiveTabId(request.id);
    },
    []
  );

  const selectTab = useCallback((requestId: string) => {
    setActiveTabId(requestId);
  }, []);

  const closeTab = useCallback(
    (requestId: string, force = false) => {
      const tab = tabs.find((item) => item.requestId === requestId);
      if (!tab) return true;
      const saved = findSavedRequest(collections, tab.collectionId, requestId);
      const dirty = !saved || !sameRequest(saved, tab.draft);
      if (dirty && !force) return false;

      const index = tabs.findIndex((item) => item.requestId === requestId);
      const next = tabs.filter((item) => item.requestId !== requestId);
      setTabs(next);
      if (activeTabId === requestId) {
        setActiveTabId(
          next[Math.min(index, next.length - 1)]?.requestId ?? null
        );
      }
      return true;
    },
    [tabs, collections, activeTabId]
  );

  const closeTabs = useCallback(
    (requestIds: string[], force = false) => {
      const idSet = new Set(requestIds);
      if (idSet.size === 0) return true;

      const dirty = tabs.filter((tab) => {
        if (!idSet.has(tab.requestId)) return false;
        const saved = findSavedRequest(
          collections,
          tab.collectionId,
          tab.requestId
        );
        return !saved || !sameRequest(saved, tab.draft);
      });
      if (dirty.length > 0 && !force) return false;

      const next = tabs.filter((tab) => !idSet.has(tab.requestId));
      setTabs(next);
      if (activeTabId && idSet.has(activeTabId)) {
        setActiveTabId(next[0]?.requestId ?? null);
      }
      return true;
    },
    [tabs, collections, activeTabId]
  );

  const updateDraft = useCallback(
    (patch: Partial<ApiRequestItem>) => {
      setTabs((prev) =>
        prev.map((tab) =>
          tab.requestId === activeTabId
            ? { ...tab, draft: { ...tab.draft, ...patch } }
            : tab
        )
      );
    },
    [activeTabId]
  );

  const saveTab = useCallback(
    (requestId: string) => {
      const tab = tabs.find((item) => item.requestId === requestId);
      if (!tab) return;
      const draft = tab.draft;
      setCollections((prev) =>
        prev.map((collection) => {
          if (collection.id !== tab.collectionId) return collection;
          const exists = collection.requests.some(
            (request) => request.id === draft.id
          );
          return {
            ...collection,
            updatedAt: Date.now(),
            requests: exists
              ? collection.requests.map((request) =>
                  request.id === draft.id ? clone(draft) : request
                )
              : [...collection.requests, clone(draft)],
          };
        })
      );
      setTabs((prev) =>
        prev.map((tab) =>
          tab.requestId === requestId
            ? { ...tab, draft: clone(draft), dirty: false }
            : tab
        )
      );
      notify("success", `Saved “${draft.name}”`);
    },
    [tabs, notify]
  );

  const saveActive = useCallback(() => {
    if (!activeTab) return;
    saveTab(activeTab.requestId);
  }, [activeTab, saveTab]);

  const sendActive = useCallback(async () => {
    if (!activeTab) return;
    const draft = activeTab.draft;
    const requestId = activeTab.requestId;
    const startedAt = Date.now();

    if (!draft.url.trim()) {
      notify("error", "Enter a request URL before sending");
      return;
    }

    const unresolved = unresolvedVariables(draft.url, activeEnv);
    draft.headers.forEach((header) => {
      if (header.enabled === false || !header.key.trim()) return;
      unresolved.push(...unresolvedVariables(header.value, activeEnv));
    });
    const uniqueUnresolved = Array.from(new Set(unresolved));
    if (uniqueUnresolved.length > 0) {
      notify(
        "error",
        `Unresolved variable${uniqueUnresolved.length > 1 ? "s" : ""}: ${uniqueUnresolved
          .map((name) => `{{${name}}}`)
          .join(", ")}`
      );
      return;
    }

    let target = resolveTemplate(draft.url, activeEnv).trim();
    if (!/^[a-zA-Z][a-zA-Z0-9+.-]*:\/\//.test(target)) {
      target = `http://${target}`;
    }

    const headers: Record<string, string> = {};
    draft.headers.forEach((header) => {
      if (header.enabled === false) return;
      if (!header.key.trim()) return;
      headers[header.key.trim()] = resolveTemplate(header.value, activeEnv);
    });

    const auth = draft.auth;
    if (auth && auth.type !== "none") {
      const hasAuthHeader = Object.keys(headers).some(
        (key) => key.toLowerCase() === "authorization"
      );
      if (auth.type === "bearer" && auth.token.trim() && !hasAuthHeader) {
        headers.Authorization = `Bearer ${resolveTemplate(
          auth.token,
          activeEnv
        )}`;
      } else if (auth.type === "basic" && !hasAuthHeader) {
        const username = resolveTemplate(auth.username, activeEnv);
        const password = resolveTemplate(auth.password, activeEnv);
        headers.Authorization = `Basic ${btoa(`${username}:${password}`)}`;
      } else if (auth.type === "api-key" && auth.key.trim()) {
        const value = resolveTemplate(auth.value, activeEnv);
        if (auth.addTo === "query") {
          target = appendQuery(target, auth.key, value);
        } else if (
          !Object.keys(headers).some(
            (key) => key.toLowerCase() === auth.key.toLowerCase()
          )
        ) {
          headers[auth.key] = value;
        }
      }
    }

    const body =
      draft.bodyType === "none" || !draft.body.trim()
        ? undefined
        : resolveTemplate(draft.body, activeEnv);

    setLoadingId(requestId);
    try {
      const result = await sendProxyRequest({
        method: draft.method,
        url: target,
        headers,
        body,
      });
      const data = normalizeData(result.data);
      const response: ApiResponseState = {
        status: result.status,
        time: result.time,
        data,
        at: Date.now(),
        size: result.size ?? byteLength(data),
        headers: result.headers ?? {},
        contentType: result.contentType ?? "",
      };
      setResponses((prev) => ({ ...prev, [requestId]: response }));
      setHistory((prev) =>
        [
          {
            id: `history-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
            timestamp: Date.now(),
            method: draft.method,
            name: draft.name,
            rawUrl: draft.url,
            resolvedUrl: target,
            status: result.status,
            time: result.time,
            size: response.size ?? 0,
            collectionId: activeTab.collectionId,
            requestId,
            environmentName: activeEnv?.name ?? "No environment",
            request: clone(draft),
          },
          ...prev,
        ].slice(0, 120)
      );
    } catch (error) {
      const message =
        error instanceof ApiError
          ? error.message
          : error instanceof Error
          ? error.message
          : String(error);
      const data = JSON.stringify(
        {
          error: "Request could not be completed",
          detail: message,
          hint: `Start the Relay API proxy at ${API_BASE_URL} and try again.`,
        },
        null,
        2
      );
      const response: ApiResponseState = {
        status: 0,
        time: Date.now() - startedAt,
        data,
        at: Date.now(),
        networkError: true,
        size: byteLength(data),
        headers: {},
      };
      setResponses((prev) => ({ ...prev, [requestId]: response }));
      setHistory((prev) =>
        [
          {
            id: `history-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
            timestamp: Date.now(),
            method: draft.method,
            name: draft.name,
            rawUrl: draft.url,
            resolvedUrl: target,
            status: 0,
            time: Date.now() - startedAt,
            size: response.size ?? 0,
            collectionId: activeTab.collectionId,
            requestId,
            environmentName: activeEnv?.name ?? "No environment",
            request: clone(draft),
            networkError: true,
          },
          ...prev,
        ].slice(0, 120)
      );
      notify("error", "Proxy unreachable — diagnostics are in the response");
    } finally {
      setLoadingId(null);
    }
  }, [activeTab, activeEnv, notify]);

  const createCollection = useCallback(
    (name: string, description = "") => {
      const id = `col-${Date.now().toString(36)}`;
      setCollections((prev) => [
        ...prev,
        {
          id,
          name: name.trim() || "Untitled Collection",
          description,
          open: true,
          requests: [],
          updatedAt: Date.now(),
        },
      ]);
      notify("success", `Collection “${name.trim() || "Untitled"}” created`);
      return id;
    },
    [notify]
  );

  const updateCollection = useCallback(
    (id: string, patch: Partial<CollectionItem>) => {
      setCollections((prev) =>
        prev.map((collection) =>
          collection.id === id
            ? { ...collection, ...patch, updatedAt: Date.now() }
            : collection
        )
      );
    },
    []
  );

  const deleteCollection = useCallback(
    (id: string) => {
      const target = collections.find((collection) => collection.id === id);
      const nextTabs = tabs.filter((tab) => tab.collectionId !== id);
      setTabs(nextTabs);
      if (!nextTabs.some((tab) => tab.requestId === activeTabId)) {
        setActiveTabId(nextTabs[0]?.requestId ?? null);
      }
      setCollections((prev) =>
        prev.filter((collection) => collection.id !== id)
      );
      notify("info", `Deleted “${target?.name ?? "collection"}”`);
    },
    [collections, tabs, activeTabId, notify]
  );

  const createRequest = useCallback(
    (collectionId?: string, folderId?: string | null) => {
      let targetId =
        collectionId ?? activeTab?.collectionId ?? collections[0]?.id;
      if (!targetId) {
        targetId = `col-${Date.now().toString(36)}`;
        setCollections([
          {
            id: targetId,
            name: "Scratch",
            description: "Quick requests",
            open: true,
            folders: [],
            requests: [],
            updatedAt: Date.now(),
          },
        ]);
      }
      const request: ApiRequestItem = {
        id: `req-${Date.now().toString(36)}-${Math.random()
          .toString(36)
          .slice(2, 5)}`,
        folderId: folderId ?? null,
        name: "Untitled Request",
        description: "",
        method: "GET",
        url: "{{base_url}}/posts/1",
        headers: [{ key: "Accept", value: "application/json", enabled: true }],
        body: "",
        bodyType: "none",
        auth: clone(EMPTY_AUTH),
      };
      setCollections((prev) =>
        prev.map((collection) =>
          collection.id === targetId
            ? {
                ...collection,
                open: true,
                updatedAt: Date.now(),
                requests: [...collection.requests, clone(request)],
              }
            : collection
        )
      );
      setTabs((prev) => [
        ...prev,
        {
          requestId: request.id,
          collectionId: targetId as string,
          draft: request,
          dirty: false,
          openedAt: Date.now(),
        },
      ]);
      setActiveTabId(request.id);
      notify("info", "New request created");
    },
    [activeTab, collections, notify]
  );

  const duplicateRequest = useCallback(
    (collectionId: string, request: ApiRequestItem) => {
      const copy: ApiRequestItem = {
        ...clone(request),
        id: `req-${Date.now().toString(36)}-${Math.random()
          .toString(36)
          .slice(2, 5)}`,
        name: `${request.name} (Copy)`,
      };
      setCollections((prev) =>
        prev.map((collection) =>
          collection.id === collectionId
            ? {
                ...collection,
                updatedAt: Date.now(),
                requests: [...collection.requests, copy],
              }
            : collection
        )
      );
      setTabs((prev) => [
        ...prev,
        {
          requestId: copy.id,
          collectionId,
          draft: clone(copy),
          dirty: false,
          openedAt: Date.now(),
        },
      ]);
      setActiveTabId(copy.id);
      notify("info", `Duplicated “${request.name}”`);
    },
    [notify]
  );

  const deleteRequest = useCallback(
    (collectionId: string, requestId: string) => {
      setCollections((prev) =>
        prev.map((collection) =>
          collection.id === collectionId
            ? {
                ...collection,
                updatedAt: Date.now(),
                requests: collection.requests.filter(
                  (request) => request.id !== requestId
                ),
              }
            : collection
        )
      );
      const index = tabs.findIndex((tab) => tab.requestId === requestId);
      const nextTabs = tabs.filter((tab) => tab.requestId !== requestId);
      setTabs(nextTabs);
      if (activeTabId === requestId) {
        setActiveTabId(
          nextTabs[
            Math.min(Math.max(index, 0), Math.max(nextTabs.length - 1, 0))
          ]?.requestId ?? null
        );
      }
      notify("info", "Request deleted");
    },
    [tabs, activeTabId, notify]
  );

  const moveRequest = useCallback(
    (
      fromCollectionId: string,
      toCollectionId: string,
      requestId: string,
      toFolderId: string | null = null
    ) => {
      let movedName = "";
      let destinationName = "collection";

      setCollections((prev) => {
        const from = prev.find(
          (collection) => collection.id === fromCollectionId
        );
        const moved = from?.requests.find(
          (request) => request.id === requestId
        );
        if (!moved) return prev;
        movedName = moved.name;
        destinationName =
          prev.find((collection) => collection.id === toCollectionId)?.name ??
          destinationName;
        const updatedMoved = { ...moved, folderId: toFolderId ?? null };

        return prev.map((collection) => {
          if (
            collection.id === fromCollectionId &&
            fromCollectionId === toCollectionId
          ) {
            return {
              ...collection,
              updatedAt: Date.now(),
              requests: collection.requests.map((request) =>
                request.id === requestId ? updatedMoved : request
              ),
            };
          }
          if (collection.id === fromCollectionId) {
            return {
              ...collection,
              updatedAt: Date.now(),
              requests: collection.requests.filter(
                (request) => request.id !== requestId
              ),
            };
          }
          if (collection.id === toCollectionId) {
            return {
              ...collection,
              open: true,
              updatedAt: Date.now(),
              requests: [...collection.requests, updatedMoved],
            };
          }
          return collection;
        });
      });

      setTabs((prev) =>
        prev.map((tab) =>
          tab.requestId === requestId
            ? { ...tab, collectionId: toCollectionId }
            : tab
        )
      );
      if (movedName) {
        notify("success", `Moved “${movedName}” to “${destinationName}”`);
      }
    },
    [notify]
  );

  const createFolder = useCallback(
    (collectionId: string, name: string, parentId?: string | null) => {
      const id = `fld-${Date.now().toString(36)}-${Math.random()
        .toString(36)
        .slice(2, 5)}`;
      const folder: FolderItem = {
        id,
        name: name.trim() || "New folder",
        parentId: parentId ?? null,
        open: true,
      };
      setCollections((prev) =>
        prev.map((collection) =>
          collection.id === collectionId
            ? {
                ...collection,
                updatedAt: Date.now(),
                folders: [...(collection.folders ?? []), folder],
              }
            : collection
        )
      );
      notify("success", `Folder “${folder.name}” created`);
      return id;
    },
    [notify]
  );

  const renameFolder = useCallback(
    (collectionId: string, folderId: string, name: string) => {
      setCollections((prev) =>
        prev.map((collection) =>
          collection.id === collectionId
            ? {
                ...collection,
                updatedAt: Date.now(),
                folders: (collection.folders ?? []).map((folder) =>
                  folder.id === folderId
                    ? { ...folder, name: name.trim() || folder.name }
                    : folder
                ),
              }
            : collection
        )
      );
    },
    []
  );

  const toggleFolder = useCallback((collectionId: string, folderId: string) => {
    setCollections((prev) =>
      prev.map((collection) =>
        collection.id === collectionId
          ? {
              ...collection,
              folders: (collection.folders ?? []).map((folder) =>
                folder.id === folderId
                  ? { ...folder, open: !folder.open }
                  : folder
              ),
            }
          : collection
      )
    );
  }, []);

  const deleteFolder = useCallback(
    (collectionId: string, folderId: string) => {
      setCollections((prev) =>
        prev.map((collection) => {
          if (collection.id !== collectionId) return collection;
          const folders = collection.folders ?? [];
          const doomed = new Set<string>([folderId]);
          let changed = true;
          while (changed) {
            changed = false;
            folders.forEach((folder) => {
              if (
                folder.parentId &&
                doomed.has(folder.parentId) &&
                !doomed.has(folder.id)
              ) {
                doomed.add(folder.id);
                changed = true;
              }
            });
          }
          return {
            ...collection,
            updatedAt: Date.now(),
            folders: folders.filter((folder) => !doomed.has(folder.id)),
            requests: collection.requests.map((request) =>
              request.folderId && doomed.has(request.folderId)
                ? { ...request, folderId: null }
                : request
            ),
          };
        })
      );
      notify("info", "Folder removed — its requests moved to the collection root");
    },
    [notify]
  );

  const setActiveEnv = useCallback((id: string) => {
    setActiveEnvId(id);
  }, []);

  const createEnvironment = useCallback(
    (name: string) => {
      const id = `env-${Date.now().toString(36)}`;
      const colors = ["#8bd39a", "#e8b96c", "#e68d83", "#8fbce3", "#d7a2d1"];
      const env: Environment = {
        id,
        name: name.trim() || "New Environment",
        color: colors[environments.length % colors.length],
        variables: [],
      };
      setEnvironments((prev) => [...prev, env]);
      setActiveEnvId(id);
      notify("success", `Environment “${env.name}” created`);
    },
    [environments.length, notify]
  );

  const updateEnvironment = useCallback(
    (id: string, updater: (env: Environment) => Environment) => {
      setEnvironments((prev) =>
        prev.map((env) => (env.id === id ? updater(env) : env))
      );
    },
    []
  );

  const deleteEnvironment = useCallback(
    (id: string) => {
      if (environments.length <= 1) {
        notify("error", "Keep at least one environment in the workspace");
        return;
      }
      const remaining = environments.filter((env) => env.id !== id);
      setEnvironments(remaining);
      if (activeEnvId === id) setActiveEnvId(remaining[0].id);
      notify("info", "Environment removed");
    },
    [environments, activeEnvId, notify]
  );

  const setTheme = useCallback((theme: Theme) => {
    setSettings((prev) => ({ ...prev, theme }));
  }, []);

  const toggleTheme = useCallback(() => {
    setSettings((prev) => ({
      ...prev,
      theme: prev.theme === "dark" ? "light" : "dark",
    }));
  }, []);

  const setSplit = useCallback((split: number) => {
    setSettings((prev) => ({
      ...prev,
      split: Math.min(76, Math.max(30, split)),
    }));
  }, []);

  const setExplorerOpen = useCallback((open: boolean) => {
    setSettings((prev) => ({ ...prev, explorerOpen: open }));
  }, []);

  const setResponseView = useCallback((view: "pretty" | "raw") => {
    setSettings((prev) => ({ ...prev, responseView: view }));
  }, []);

  const setDensity = useCallback(
    (density: WorkspaceSettings["density"]) => {
      setSettings((prev) => ({ ...prev, density }));
    },
    []
  );

  const clearHistory = useCallback(() => {
    setHistory([]);
    notify("info", "Execution history cleared");
  }, [notify]);

  const replayHistory = useCallback(
    (entry: HistoryEntry) => {
      if (!entry.request) {
        notify("error", "This history entry has no request snapshot");
        return;
      }
      const existingCollection = collections.find((collection) =>
        collection.requests.some((request) => request.id === entry.requestId)
      );
      if (existingCollection) {
        setTabs((prev) => {
          if (prev.some((tab) => tab.requestId === entry.requestId)) {
            return prev.map((tab) =>
              tab.requestId === entry.requestId
                ? { ...tab, draft: clone(entry.request as ApiRequestItem) }
                : tab
            );
          }
          return [
            ...prev,
            {
              requestId: entry.requestId,
              collectionId: existingCollection.id,
              draft: clone(entry.request as ApiRequestItem),
              dirty: false,
              openedAt: Date.now(),
            },
          ];
        });
        setActiveTabId(entry.requestId);
        notify("info", `Reopened “${entry.name}”`);
        return;
      }
      const targetCollection = collections[0];
      if (!targetCollection) {
        notify("error", "Create a collection before restoring a request");
        return;
      }
      const restored: ApiRequestItem = {
        ...clone(entry.request),
        id: `req-${Date.now().toString(36)}-${Math.random()
          .toString(36)
          .slice(2, 5)}`,
      };
      setCollections((prev) =>
        prev.map((collection) =>
          collection.id === targetCollection.id
            ? {
                ...collection,
                updatedAt: Date.now(),
                requests: [...collection.requests, restored],
              }
            : collection
        )
      );
      setTabs((prev) => [
        ...prev,
        {
          requestId: restored.id,
          collectionId: targetCollection.id,
          draft: clone(restored),
          dirty: false,
          openedAt: Date.now(),
        },
      ]);
      setActiveTabId(restored.id);
      notify("success", `Restored “${entry.name}” into ${targetCollection.name}`);
    },
    [collections, notify]
  );

  const exportTarget = useMemo(
    () => collections.find((collection) => collection.id === exportId) ?? null,
    [collections, exportId]
  );

  const openExport = useCallback((collectionId: string) => {
    setExportId(collectionId);
  }, []);
  const closeExport = useCallback(() => setExportId(null), []);
  const focusUrl = useCallback(() => setFocusUrlRequest((prev) => prev + 1), []);

  const importWorkspace = useCallback(
    (payload: unknown) => {
      if (!payload || typeof payload !== "object") {
        notify("error", "That file is not a Relay workspace");
        return false;
      }
      const data = payload as {
        collections?: unknown;
        environments?: unknown;
        activeEnvironmentId?: unknown;
      };
      if (!Array.isArray(data.collections) || data.collections.length === 0) {
        notify("error", "Workspace file contains no collections");
        return false;
      }
      const nextCollections = (data.collections as CollectionItem[]).map(
        (collection) => normalizeCollection(collection)
      );
      const nextEnvironments =
        Array.isArray(data.environments) && data.environments.length > 0
          ? (data.environments as Environment[])
          : environments;
      setCollections(nextCollections);
      setEnvironments(nextEnvironments);
      const requestedEnv =
        typeof data.activeEnvironmentId === "string"
          ? data.activeEnvironmentId
          : "";
      setActiveEnvId(
        nextEnvironments.some((env) => env.id === requestedEnv)
          ? requestedEnv
          : nextEnvironments[0].id
      );
      setTabs([]);
      setActiveTabId(null);
      notify(
        "success",
        `Imported ${nextCollections.length} collections and ${nextEnvironments.length} environments`
      );
      return true;
    },
    [environments, notify]
  );

  const value: WorkspaceContextValue = {
    hydrated,
    session,
    login,
    signup,
    loginLocal,
    logout,
    workspaces,
    activeWorkspaceId,
    activeWorkspaceName,
    workspacePersistence,
    createWorkspace,
    switchWorkspace,
    renameWorkspace,
    deleteWorkspace,
    collections,
    environments,
    activeEnv,
    activeEnvId,
    setActiveEnvId: setActiveEnv,
    tabs,
    activeTab,
    activeRequest,
    activeResponse,
    activeLoading,
    activeDirty,
    dirtyTabIds,
    openRequest,
    selectTab,
    closeTab,
    closeTabs,
    updateDraft,
    saveActive,
    saveTab,
    sendActive,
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
    createEnvironment,
    updateEnvironment,
    deleteEnvironment,
    settings,
    setTheme,
    toggleTheme,
    setSplit,
    setExplorerOpen,
    setResponseView,
    setDensity,
    history,
    clearHistory,
    replayHistory,
    webhookEvents,
    selectedEvent,
    selectEvent,
    clearEvents,
    simulateWebhook,
    sseStatus,
    endpoints,
    activeEndpoint,
    activeEndpointId,
    selectEndpoint,
    createEndpoint,
    saveEndpointRules,
    deleteEndpoint,
    toasts,
    notify,
    dismissToast,
    exportTarget,
    openExport,
    closeExport,
    importWorkspace,
    focusUrlRequest,
    focusUrl,
  };

  return (
    <WorkspaceContext.Provider value={value}>
      {children}
    </WorkspaceContext.Provider>
  );
}

export function useWorkspace(): WorkspaceContextValue {
  const context = useContext(WorkspaceContext);
  if (!context) {
    throw new Error("useWorkspace must be used inside WorkspaceProvider");
  }
  return context;
}

export type { ApiRequestItem, Method, Session };
