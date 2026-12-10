export type Method =
  | "GET"
  | "POST"
  | "PUT"
  | "PATCH"
  | "DELETE"
  | "HEAD"
  | "OPTIONS";

export type Theme = "dark" | "light";

export type AuthType = "none" | "bearer" | "basic" | "api-key";

export interface RequestAuth {
  type: AuthType;
  token: string;
  username: string;
  password: string;
  key: string;
  value: string;
  addTo: "header" | "query";
}

export interface RequestHeader {
  key: string;
  value: string;
  enabled?: boolean;
}

export interface FolderItem {
  id: string;
  name: string;
  parentId?: string | null;
  open: boolean;
}

export interface ApiRequestItem {
  id: string;
  folderId?: string | null;
  name: string;
  description?: string;
  method: Method;
  url: string;
  headers: RequestHeader[];
  body: string;
  bodyType?: "json" | "text" | "none";
  auth?: RequestAuth;
}

export interface CollectionItem {
  id: string;
  name: string;
  description?: string;
  open: boolean;
  updatedAt?: number;
  folders?: FolderItem[];
  requests: ApiRequestItem[];
}

export interface EnvVariable {
  id: string;
  key: string;
  value: string;
  secret: boolean;
  enabled: boolean;
  description?: string;
}

export interface Environment {
  id: string;
  name: string;
  color: string;
  variables: EnvVariable[];
}

export interface Session {
  token: string;
  user: {
    name: string;
    email: string;
  };
  mode: "remote" | "local";
}

export interface WorkspaceSummary {
  id: string;
  name: string;
  description: string;
  isDefault?: boolean;
  activeEnvironmentId?: string;
  collections?: CollectionItem[];
  environments?: Environment[];
  createdAt?: string | null;
  updatedAt?: string | null;
}

export interface RequestTab {
  requestId: string;
  collectionId: string;
  draft: ApiRequestItem;
  dirty: boolean;
  openedAt: number;
}

export interface ApiResponseState {
  status: number;
  time: number;
  data: string;
  at?: number;
  size?: number;
  headers?: Record<string, string>;
  contentType?: string;
  networkError?: boolean;
}

export interface HistoryEntry {
  id: string;
  timestamp: number;
  method: Method;
  name: string;
  rawUrl: string;
  resolvedUrl: string;
  status: number;
  time: number;
  size: number;
  collectionId: string;
  requestId: string;
  environmentName: string;
  request: ApiRequestItem;
  networkError?: boolean;
}

export interface WebhookEvent {
  id: string;
  timestamp: string;
  method: Method;
  status: number;
  ip: string;
  latencyMs: number;
  headers: Record<string, string>;
  query?: Record<string, string>;
  body: Record<string, unknown> | unknown;
}

export interface WorkspaceSettings {
  theme: Theme;
  split: number;
  explorerOpen: boolean;
  responseView: "pretty" | "raw";
  density: "compact" | "comfortable";
}

export interface MockRule {
  id?: string;
  endpointId?: string;
  headerKey: string;
  headerValue: string;
  statusCode: number;
  delayMs: number;
  responseBody: string;
  enabled?: boolean;
}

export interface MockEndpoint {
  id: string;
  endpointId: string;
  name: string;
  isDemo?: boolean;
  rules: MockRule[];
  createdAt?: string | null;
  updatedAt?: string | null;
}
