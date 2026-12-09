import { API_BASE_URL } from "@/lib/constants";
import { Method, MockRule, Session } from "@/types/relay";

export class ApiError extends Error {
  status?: number;
  constructor(message: string, status?: number) {
    super(message);
    this.name = "ApiError";
    this.status = status;
  }
}

async function requestJson<T>(
  path: string,
  init: RequestInit,
  timeoutMs = 20_000
): Promise<T> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const response = await fetch(`${API_BASE_URL}${path}`, {
      ...init,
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
    6_000
  );
  if (!result?.token) {
    throw new ApiError("Authentication service returned no token");
  }
  return { token: result.token, user: result.user, mode: "remote" };
}

export interface ProxyPayload {
  status: number;
  time: number;
  data: unknown;
  headers?: Record<string, string>;
  contentType?: string;
  size?: number;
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
    input.timeoutMs ?? 30_000
  );
}

export async function fetchMockRule(endpointId: string): Promise<MockRule> {
  const result = await requestJson<{ rule: MockRule }>(
    `/api/endpoints/${endpointId}/rules`,
    { method: "GET" },
    8_000
  );
  return result.rule;
}

export async function updateMockRule(
  endpointId: string,
  rule: Omit<MockRule, "endpointId">
): Promise<MockRule> {
  const result = await requestJson<{ rule: MockRule }>(
    `/api/endpoints/${endpointId}/rules`,
    {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(rule),
    },
    10_000
  );
  return result.rule;
}

export async function fireMockWebhook(
  endpointUrl: string,
  source: string,
  payload: Record<string, unknown>
): Promise<void> {
  await requestJson(
    endpointUrl.replace(API_BASE_URL, ""),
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
