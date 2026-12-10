import { API_BASE_URL, DEFAULT_MOCK_RULE } from "@/lib/constants";
import {
  Method,
  MockEndpoint,
  MockRule,
  Session,
  WorkspaceSummary,
} from "@/types/relay";

export class ApiError extends Error {
  status?: number;
  constructor(message: string, status?: number) {
    super(message);
    this.name = "ApiError";
    this.status = status;
  }
}

let authToken: string | null = null;

export function setAuthToken(token: string | null): void {
  authToken = token;
}

export function getAuthToken(): string | null {
  return authToken;
}

async function requestJson<T>(
  path: string,
  init: RequestInit = {},
  timeoutMs = 20_000
): Promise<T> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  const url = /^https?:\/\//i.test(path) ? path : `${API_BASE_URL}${path}`;
  const headers = new Headers(init.headers as HeadersInit | undefined);
  if (authToken && !headers.has("Authorization")) {
    headers.set("Authorization", `Bearer ${authToken}`);
  }
  try {
    const response = await fetch(url, {
      ...init,
      headers,
      signal: controller.signal,
    });
    const text = await response.text();
    let payload: unknown = null;
    try {
      payload = text ? JSON.parse(text) : null;
    } catch {
      payload = text;
    }
    if (!response.ok) {
      const message =
        payload && typeof payload === "object" && "error" in payload
          ? String((payload as { error: unknown }).error)
          : `Request failed with ${response.status}`;
      throw new ApiError(message, response.status);
    }
    return payload as T;
  } finally {
    clearTimeout(timer);
  }
}

// ---------------------------------------------------------------------- auth

export async function loginRequest(
  email: string,
  password: string
): Promise<Session> {
  const result = await requestJson<{
    token: string;
    user: { name: string; email: string };
  }>(
    "/api/auth/login",
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email, password }),
    },
    8_000
  );
  if (!result?.token) {
    throw new ApiError("Authentication service returned no token");
  }
  return { token: result.token, user: result.user, mode: "remote" };
}

export async function signupRequest(
  name: string,
  email: string,
  password: string
): Promise<Session> {
  const result = await requestJson<{
    token: string;
    user: { name: string; email: string };
  }>(
    "/api/auth/signup",
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name, email, password }),
    },
    10_000
  );
  if (!result?.token) {
    throw new ApiError("Signup service returned no token");
  }
  return { token: result.token, user: result.user, mode: "remote" };
}

// ----------------------------------------------------------------- workspaces

export interface WorkspaceInput {
  name?: string;
  description?: string;
  collections?: unknown;
  environments?: unknown;
  activeEnvironmentId?: string;
}

export async function listWorkspaces(): Promise<WorkspaceSummary[]> {
  const result = await requestJson<{ workspaces: WorkspaceSummary[] }>(
    "/api/workspaces"
  );
  return result.workspaces ?? [];
}

export async function getWorkspace(id: string): Promise<WorkspaceSummary> {
  const result = await requestJson<{ workspace: WorkspaceSummary }>(
    `/api/workspaces/${encodeURIComponent(id)}`
  );
  return result.workspace;
}

export async function createWorkspace(
  input: WorkspaceInput
): Promise<WorkspaceSummary> {
  const result = await requestJson<{ workspace: WorkspaceSummary }>(
    "/api/workspaces",
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(input),
    }
  );
  return result.workspace;
}

export async function updateWorkspace(
  id: string,
  input: WorkspaceInput
): Promise<WorkspaceSummary> {
  const result = await requestJson<{ workspace: WorkspaceSummary }>(
    `/api/workspaces/${encodeURIComponent(id)}`,
    {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(input),
    },
    20_000
  );
  return result.workspace;
}

export async function deleteWorkspace(id: string): Promise<void> {
  await requestJson(`/api/workspaces/${encodeURIComponent(id)}`, {
    method: "DELETE",
  });
}

// --------------------------------------------------------------- mock endpoints

export async function listMockEndpoints(): Promise<MockEndpoint[]> {
  const result = await requestJson<{ endpoints: MockEndpoint[] }>(
    "/api/endpoints"
  );
  return result.endpoints ?? [];
}

export async function getMockEndpoint(
  endpointId: string
): Promise<MockEndpoint> {
  const result = await requestJson<{ endpoint: MockEndpoint }>(
    `/api/endpoints/${encodeURIComponent(endpointId)}`
  );
  return result.endpoint;
}

export async function createMockEndpoint(input: {
  name?: string;
  endpointId?: string;
  rules?: MockRule[];
}): Promise<MockEndpoint> {
  const result = await requestJson<{ endpoint: MockEndpoint }>("/api/endpoints", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(input),
  });
  return result.endpoint;
}

export async function updateMockEndpoint(
  endpointId: string,
  input: { name?: string; rules?: MockRule[] }
): Promise<MockEndpoint> {
  const result = await requestJson<{ endpoint: MockEndpoint }>(
    `/api/endpoints/${encodeURIComponent(endpointId)}`,
    {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(input),
    }
  );
  return result.endpoint;
}

export async function deleteMockEndpoint(endpointId: string): Promise<void> {
  await requestJson(`/api/endpoints/${encodeURIComponent(endpointId)}`, {
    method: "DELETE",
  });
}

// ------------------------------------------------------------- legacy rule API
// Retained for callers built against the first single-rule backend.

export async function fetchMockRule(endpointId: string): Promise<MockRule> {
  const endpoint = await getMockEndpoint(endpointId);
  const rule = endpoint.rules?.[0];
  return { ...DEFAULT_MOCK_RULE, ...(rule ?? {}), endpointId };
}

export async function updateMockRule(
  endpointId: string,
  rule: Omit<MockRule, "endpointId">
): Promise<MockRule> {
  const endpoint = await getMockEndpoint(endpointId);
  const rules = [...(endpoint.rules ?? [])];
  rules[0] = { ...rule, id: rules[0]?.id };
  const updated = await updateMockEndpoint(endpointId, { rules });
  return { ...(updated.rules[0] ?? rule), endpointId };
}

// ---------------------------------------------------------------------- proxy

export interface ProxyPayload {
  status: number;
  time: number;
  data: unknown;
  headers?: Record<string, string>;
  contentType?: string;
  size?: number;
  binary?: boolean;
  base64?: string;
}

export async function sendProxyRequest(input: {
  method: Method;
  url: string;
  headers: Record<string, string>;
  body?: string;
  timeoutMs?: number;
}): Promise<ProxyPayload> {
  return requestJson<ProxyPayload>(
    "/api/proxy",
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        method: input.method,
        url: input.url,
        headers: input.headers,
        body: input.body,
      }),
    },
    input.timeoutMs ?? 40_000
  );
}

export async function fireMockWebhook(
  endpointUrl: string,
  source: string,
  payload: Record<string, unknown>
): Promise<void> {
  await requestJson(
    endpointUrl,
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-webhook-source": source,
      },
      body: JSON.stringify(payload),
    },
    12_000
  );
}
