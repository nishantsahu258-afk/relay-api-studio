import {
  ApiRequestItem,
  CollectionItem,
  Environment,
  Method,
  MockRule,
  WebhookEvent,
} from "@/types/relay";

// The API origin is resolved at build time. `NEXT_PUBLIC_API_URL` wins when it
// points somewhere real; empty values and the retired Render host fall back to
// the environment default so an old deployment variable cannot break the app.
const LEGACY_API_HOSTS = ["relay-api-backend.onrender.com"];
const FALLBACK_API_URL =
  process.env.NODE_ENV === "production"
    ? "https://relay-backend-dmm8.onrender.com"
    : "http://localhost:5000";

const configuredApiUrl = (process.env.NEXT_PUBLIC_API_URL || "")
  .trim()
  .replace(/\/+$/, "");

export const API_BASE_URL = (
  !configuredApiUrl ||
  LEGACY_API_HOSTS.some((host) => configuredApiUrl.includes(host))
    ? FALLBACK_API_URL
    : configuredApiUrl
).replace(/\/+$/, "");

export const MOCK_ENDPOINT_ID = "ep_9x2k1";
export const MOCK_ENDPOINT_URL = `${API_BASE_URL}/api/mock/${MOCK_ENDPOINT_ID}`;
export const SSE_ENDPOINT_URL = `${API_BASE_URL}/api/stream/${MOCK_ENDPOINT_ID}`;

export const METHODS: Method[] = [
  "GET",
  "POST",
  "PUT",
  "PATCH",
  "DELETE",
  "HEAD",
  "OPTIONS",
];

export const METHOD_VAR: Record<Method, string> = {
  GET: "var(--method-get)",
  POST: "var(--method-post)",
  PUT: "var(--method-put)",
  PATCH: "var(--method-patch)",
  DELETE: "var(--method-delete)",
  HEAD: "var(--method-other)",
  OPTIONS: "var(--method-other)",
};

export const METHOD_DESCRIPTION: Record<Method, string> = {
  GET: "Read a resource",
  POST: "Create a resource",
  PUT: "Replace a resource",
  PATCH: "Modify part of a resource",
  DELETE: "Remove a resource",
  HEAD: "Read headers only",
  OPTIONS: "Describe capabilities",
};

export const STORAGE_KEYS = {
  collections: "relay.collections.v3",
  environments: "relay.environments.v3",
  activeEnv: "relay.activeEnv.v3",
  tabs: "relay.tabs.v3",
  activeTab: "relay.activeTab.v3",
  history: "relay.history.v3",
  session: "relay.session.v3",
  settings: "relay.settings.v3",
  workspaces: "relay.workspaces.v3",
  activeWorkspace: "relay.activeWorkspace.v3",
  endpoints: "relay.endpoints.v3",
  activeEndpoint: "relay.activeEndpoint.v3",
} as const;

const seedRequest = (
  id: string,
  name: string,
  description: string,
  method: Method,
  url: string,
  headers: ApiRequestItem["headers"],
  body = "",
  bodyType: ApiRequestItem["bodyType"] = "json",
  folderId: string | null = null
): ApiRequestItem => ({
  id,
  folderId,
  name,
  description,
  method,
  url,
  headers,
  body,
  bodyType,
  auth: {
    type: "none",
    token: "",
    username: "",
    password: "",
    key: "",
    value: "",
    addTo: "header",
  },
});

export const INITIAL_COLLECTIONS: CollectionItem[] = [
  {
    id: "col-payments",
    name: "Payments & Checkout",
    description: "Payment intents, customer records and checkout confirmation.",
    open: true,
    requests: [
      seedRequest(
        "req-list-customers",
        "List Customers",
        "Paginated customer directory used by the checkout drawer.",
        "GET",
        "{{base_url}}/users?_limit=5",
        [{ key: "Accept", value: "application/json", enabled: true }],
        "",
        "none"
      ),
      seedRequest(
        "req-payment-intent",
        "Create Payment Intent",
        "Creates an intent and attaches the sandbox bearer token.",
        "POST",
        "{{base_url}}/posts",
        [
          { key: "Content-Type", value: "application/json", enabled: true },
          {
            key: "Authorization",
            value: "Bearer {{api_token}}",
            enabled: true,
          },
        ],
        JSON.stringify(
          {
            amount: 2499,
            currency: "inr",
            customer: "cus_98a7bc",
            metadata: { source: "checkout-web" },
          },
          null,
          2
        )
      ),
      seedRequest(
        "req-void-payment",
        "Void Payment",
        "Reverses a captured payment intent.",
        "DELETE",
        "{{base_url}}/posts/1",
        [{ key: "Authorization", value: "Bearer {{api_token}}", enabled: true }],
        "",
        "none"
      ),
    ],
  },
  {
    id: "col-auth",
    name: "Auth & Users",
    description: "Session verification and profile mutation endpoints.",
    open: false,
    folders: [
      { id: "fld-auth-sessions", name: "Sessions", parentId: null, open: true },
      {
        id: "fld-auth-profiles",
        name: "Profiles",
        parentId: "fld-auth-sessions",
        open: true,
      },
    ],
    requests: [
      seedRequest(
        "req-verify-session",
        "Verify Session",
        "Checks whether the current operator token is still valid.",
        "GET",
        "{{base_url}}/todos/1",
        [{ key: "Authorization", value: "Bearer {{api_token}}", enabled: true }],
        "",
        "none",
        "fld-auth-sessions"
      ),
      seedRequest(
        "req-patch-profile",
        "Patch Profile",
        "Partial profile update with a workspace header.",
        "PATCH",
        "{{base_url}}/posts/1",
        [
          { key: "Content-Type", value: "application/json", enabled: true },
          { key: "X-Workspace", value: "{{workspace_id}}", enabled: true },
        ],
        JSON.stringify({ name: "Nishant", role: "engineer" }, null, 2),
        "json",
        "fld-auth-profiles"
      ),
    ],
  },
  {
    id: "col-webhooks",
    name: "Webhook Payloads",
    description: "Replay fixtures captured by the local mock receiver.",
    open: false,
    requests: [
      seedRequest(
        "req-webhook-smoke",
        "Webhook Smoke Test",
        "Posts a synthetic order.paid event to the mock ingress.",
        "POST",
        "{{mock_url}}/api/mock/{{endpoint_id}}",
        [
          { key: "Content-Type", value: "application/json", enabled: true },
          { key: "X-Webhook-Source", value: "relay-studio", enabled: true },
        ],
        JSON.stringify(
          { event: "order.paid", order_id: "ord_48213", amount: 49900 },
          null,
          2
        )
      ),
    ],
  },
];

export const INITIAL_ENVIRONMENTS: Environment[] = [
  {
    id: "env-dev",
    name: "Development",
    color: "#8bd39a",
    variables: [
      {
        id: "var-base-dev",
        key: "base_url",
        value: "https://jsonplaceholder.typicode.com",
        secret: false,
        enabled: true,
        description: "Upstream API origin",
      },
      {
        id: "var-token-dev",
        key: "api_token",
        value: "dev_tok_98x7a",
        secret: true,
        enabled: true,
        description: "Sandbox bearer token",
      },
      {
        id: "var-ws-dev",
        key: "workspace_id",
        value: "ws_dev_01",
        secret: false,
        enabled: true,
      },
      {
        id: "var-mock-dev",
        key: "mock_url",
        value: API_BASE_URL,
        secret: false,
        enabled: true,
      },
      {
        id: "var-endpoint-dev",
        key: "endpoint_id",
        value: "ep_9x2k1",
        secret: false,
        enabled: true,
      },
    ],
  },
  {
    id: "env-staging",
    name: "Staging",
    color: "#e8b96c",
    variables: [
      {
        id: "var-base-stg",
        key: "base_url",
        value: "https://jsonplaceholder.typicode.com",
        secret: false,
        enabled: true,
        description: "Staging mirror",
      },
      {
        id: "var-token-stg",
        key: "api_token",
        value: "stg_tok_44k2p",
        secret: true,
        enabled: true,
      },
      {
        id: "var-ws-stg",
        key: "workspace_id",
        value: "ws_stg_02",
        secret: false,
        enabled: true,
      },
      {
        id: "var-mock-stg",
        key: "mock_url",
        value: API_BASE_URL,
        secret: false,
        enabled: true,
      },
      {
        id: "var-endpoint-stg",
        key: "endpoint_id",
        value: "ep_9x2k1",
        secret: false,
        enabled: true,
      },
    ],
  },
  {
    id: "env-prod",
    name: "Production",
    color: "#e68d83",
    variables: [
      {
        id: "var-base-prd",
        key: "base_url",
        value: "https://jsonplaceholder.typicode.com",
        secret: false,
        enabled: true,
        description: "Live origin — write with care",
      },
      {
        id: "var-token-prd",
        key: "api_token",
        value: "prd_tok_live_11z",
        secret: true,
        enabled: true,
      },
      {
        id: "var-ws-prd",
        key: "workspace_id",
        value: "ws_prd_00",
        secret: false,
        enabled: true,
      },
      {
        id: "var-mock-prd",
        key: "mock_url",
        value: API_BASE_URL,
        secret: false,
        enabled: true,
      },
      {
        id: "var-endpoint-prd",
        key: "endpoint_id",
        value: "ep_9x2k1",
        secret: false,
        enabled: true,
      },
    ],
  },
];

export const DEFAULT_MOCK_RULE: MockRule = {
  id: "rule-default",
  endpointId: MOCK_ENDPOINT_ID,
  headerKey: "x-mock-mode",
  headerValue: "rate-limit",
  statusCode: 429,
  delayMs: 2000,
  responseBody: JSON.stringify(
    { error: "Rate limit exceeded (Simulated)" },
    null,
    2
  ),
  enabled: true,
};

export const LOCAL_WORKSPACE_ID = "local-workspace";

export const INITIAL_WEBHOOKS: WebhookEvent[] = [
  {
    id: "wh-seed-1",
    timestamp: "10:42:18",
    method: "POST",
    status: 200,
    ip: "54.187.205.235",
    latencyMs: 38,
    headers: {
      "content-type": "application/json",
      "x-stripe-signature": "t=1702012938,v1=8f9a2b...",
      "user-agent": "Stripe/1.0 (+https://stripe.com/docs/webhooks)",
    },
    query: {},
    body: {
      id: "evt_3Q9x2k1",
      type: "payment_intent.succeeded",
      data: { amount: 2499, currency: "inr", status: "succeeded" },
    },
  },
  {
    id: "wh-seed-2",
    timestamp: "10:41:05",
    method: "POST",
    status: 429,
    ip: "192.168.1.42",
    latencyMs: 2014,
    headers: {
      "content-type": "application/json",
      "x-mock-mode": "rate-limit",
    },
    query: {},
    body: { error: "Too Many Requests", retryAfterMs: 2000 },
  },
];

export function slugify(value: string): string {
  return value
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

export function statusTone(
  status: number
): "success" | "warning" | "error" | "info" {
  if (status >= 200 && status < 300) return "success";
  if (status >= 300 && status < 400) return "info";
  if (status >= 400 && status < 500) return "warning";
  return "error";
}

export function statusVar(status: number): string {
  const tone = statusTone(status);
  return tone === "success"
    ? "var(--semantic-success)"
    : tone === "warning"
    ? "var(--semantic-warning)"
    : tone === "info"
    ? "var(--semantic-info)"
    : "var(--semantic-error)";
}
