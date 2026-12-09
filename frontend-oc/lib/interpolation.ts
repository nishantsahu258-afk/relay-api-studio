import { Environment, EnvVariable } from "@/types/relay";

export const VARIABLE_PATTERN = /\{\{\s*([a-zA-Z0-9_.-]+)\s*\}\}/g;

export interface TemplateToken {
  raw: string;
  name: string;
  start: number;
  end: number;
}

export function findVariables(text: string): TemplateToken[] {
  const tokens: TemplateToken[] = [];
  if (!text) return tokens;
  const re = new RegExp(VARIABLE_PATTERN.source, "g");
  let match: RegExpExecArray | null;
  while ((match = re.exec(text)) !== null) {
    tokens.push({
      raw: match[0],
      name: match[1],
      start: match.index,
      end: match.index + match[0].length,
    });
  }
  return tokens;
}

export function variableNames(text: string): string[] {
  return Array.from(new Set(findVariables(text).map((t) => t.name)));
}

export function envVariableMap(
  env: Environment | undefined
): Map<string, EnvVariable> {
  const map = new Map<string, EnvVariable>();
  env?.variables.forEach((variable) => {
    if (variable.enabled && variable.key.trim()) {
      map.set(variable.key.trim(), variable);
    }
  });
  return map;
}

export function resolveTemplate(
  text: string,
  env: Environment | undefined
): string {
  if (!text) return text;
  const map = envVariableMap(env);
  return text.replace(
    new RegExp(VARIABLE_PATTERN.source, "g"),
    (raw, name: string) => map.get(name)?.value ?? raw
  );
}

export function unresolvedVariables(
  text: string,
  env: Environment | undefined
): string[] {
  const map = envVariableMap(env);
  return variableNames(text).filter((name) => !map.has(name));
}

export function usedVariables(text: string, env: Environment | undefined) {
  const map = envVariableMap(env);
  return variableNames(text).map((name) => ({
    name,
    resolved: map.has(name),
    value: map.get(name)?.value ?? "",
    secret: map.get(name)?.secret ?? false,
  }));
}

export function maskSecret(value: string): string {
  if (!value) return "—";
  if (value.length <= 6) return "••••••";
  return `${value.slice(0, 3)}${"•".repeat(Math.min(10, value.length - 5))}${value.slice(-2)}`;
}

export function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return "0 B";
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function byteLength(value: string): number {
  if (!value) return 0;
  if (typeof TextEncoder !== "undefined") {
    return new TextEncoder().encode(value).length;
  }
  return new Blob([value]).size;
}

export function statusText(status: number): string {
  const labels: Record<number, string> = {
    200: "OK",
    201: "Created",
    202: "Accepted",
    204: "No Content",
    206: "Partial Content",
    301: "Moved Permanently",
    302: "Found",
    304: "Not Modified",
    307: "Temporary Redirect",
    308: "Permanent Redirect",
    400: "Bad Request",
    401: "Unauthorized",
    403: "Forbidden",
    404: "Not Found",
    405: "Method Not Allowed",
    409: "Conflict",
    410: "Gone",
    418: "I'm a Teapot",
    422: "Unprocessable Entity",
    429: "Too Many Requests",
    500: "Internal Server Error",
    501: "Not Implemented",
    502: "Bad Gateway",
    503: "Service Unavailable",
    504: "Gateway Timeout",
  };
  if (labels[status]) return labels[status];
  if (status === 0) return "Transport Error";
  return status >= 500 ? "Server Error" : "Response";
}

export function statusTone(
  status: number
): "success" | "warning" | "error" | "info" {
  if (status >= 200 && status < 300) return "success";
  if (status >= 300 && status < 400) return "info";
  if (status >= 400 && status < 500) return "warning";
  return "error";
}

export function formatClock(ts: number): string {
  const date = new Date(ts);
  return date.toLocaleTimeString([], {
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hour12: false,
  });
}

export function formatDateTime(ts: number): string {
  const date = new Date(ts);
  return `${date.toLocaleDateString([], {
    month: "short",
    day: "2-digit",
  })} · ${formatClock(ts)}`;
}

export function relativeTime(ts: number): string {
  const diff = Date.now() - ts;
  if (diff < 45_000) return "just now";
  if (diff < 3_600_000) return `${Math.round(diff / 60_000)}m ago`;
  if (diff < 86_400_000) return `${Math.round(diff / 3_600_000)}h ago`;
  if (diff < 604_800_000) return `${Math.round(diff / 86_400_000)}d ago`;
  return formatDateTime(ts);
}

export function matchesQuery(haystack: string, query: string): boolean {
  return haystack.toLowerCase().includes(query.trim().toLowerCase());
}

export function uid(prefix: string): string {
  return `${prefix}-${Date.now().toString(36)}-${Math.random()
    .toString(36)
    .slice(2, 7)}`;
}

export function prettyJson(value: string): string {
  try {
    return JSON.stringify(JSON.parse(value), null, 2);
  } catch {
    return value;
  }
}

export function isValidJson(value: string): boolean {
  if (!value.trim()) return true;
  try {
    JSON.parse(value);
    return true;
  } catch {
    return false;
  }
}

export interface JsonNode {
  key: string;
  path: string;
  kind: "object" | "array" | "string" | "number" | "boolean" | "null";
  value?: string;
  children?: JsonNode[];
  size?: number;
}

export function buildJsonTree(value: unknown, key = "root", path = "$"): JsonNode {
  if (value === null) {
    return { key, path, kind: "null", value: "null" };
  }
  if (Array.isArray(value)) {
    return {
      key,
      path,
      kind: "array",
      size: value.length,
      children: value.map((item, index) =>
        buildJsonTree(item, String(index), `${path}[${index}]`)
      ),
    };
  }
  if (typeof value === "object") {
    const entries = Object.entries(value as Record<string, unknown>);
    return {
      key,
      path,
      kind: "object",
      size: entries.length,
      children: entries.map(([childKey, child]) =>
        buildJsonTree(child, childKey, `${path}.${childKey}`)
      ),
    };
  }
  return {
    key,
    path,
    kind: (typeof value === "boolean"
      ? "boolean"
      : typeof value === "number"
      ? "number"
      : "string") as JsonNode["kind"],
    value: String(value),
  };
}
