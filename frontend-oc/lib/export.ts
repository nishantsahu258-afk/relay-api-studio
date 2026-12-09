import { CollectionItem, Environment } from "@/types/relay";
import { resolveTemplate } from "@/lib/interpolation";
import { parseQueryRows } from "@/lib/url";
import { slugify } from "@/lib/constants";

export type ExportFormat = "postman" | "relay";

export interface ExportOptions {
  format: ExportFormat;
  includeEnvironment: boolean;
  resolveReferences: boolean;
  redactSecrets: boolean;
  environment?: Environment;
}

export interface ExportStats {
  collections: number;
  requests: number;
  headers: number;
  variables: number;
  bytes: number;
}

export interface ExportResult {
  filename: string;
  mime: string;
  content: string;
  stats: ExportStats;
  warnings: string[];
}

const SENSITIVE_HEADER = /authorization|api[-_]?key|token|cookie|secret/i;

function requestBody(raw: string, type?: string) {
  if (!raw.trim() || type === "none") return undefined;
  let language = type === "text" ? "text" : "json";
  if (!type) {
    try {
      JSON.parse(raw);
      language = "json";
    } catch {
      language = "text";
    }
  }
  return {
    mode: "raw",
    raw,
    options: { raw: { language } },
  };
}

function buildAuth(
  request: CollectionItem["requests"][number],
  transform: (value: string) => string
): Record<string, unknown> | undefined {
  const auth = request.auth;
  if (!auth || auth.type === "none") return undefined;

  if (auth.type === "bearer") {
    return {
      type: "bearer",
      bearer: [{ key: "token", value: transform(auth.token), type: "string" }],
    };
  }
  if (auth.type === "basic") {
    return {
      type: "basic",
      basic: [
        { key: "username", value: transform(auth.username), type: "string" },
        { key: "password", value: transform(auth.password), type: "string" },
      ],
    };
  }
  return {
    type: "apikey",
    apikey: [
      { key: "key", value: auth.key, type: "string" },
      { key: "value", value: transform(auth.value), type: "string" },
      { key: "in", value: auth.addTo, type: "string" },
    ],
  };
}

function redactSecretsIn(value: string, env: Environment | undefined): string {
  if (!env) return value;
  return env.variables.reduce((acc, variable) => {
    if (!variable.secret || !variable.value) return acc;
    return acc.split(variable.value).join("***REDACTED***");
  }, value);
}

function transformRequest(
  request: CollectionItem["requests"][number],
  options: ExportOptions
) {
  const env = options.environment;
  const transform = (value: string) => {
    const resolved = options.resolveReferences
      ? resolveTemplate(value, env)
      : value;
    return options.redactSecrets ? redactSecretsIn(resolved, env) : resolved;
  };

  const rawUrl = transform(request.url);
  const query = parseQueryRows(rawUrl).map((row) => ({
    key: row.key,
    value: row.value,
  }));
  const auth = buildAuth(request, transform);

  return {
    name: request.name,
    request: {
      method: request.method,
      header: request.headers
        .filter((header) => header.key.trim().length > 0)
        .map((header) => ({
          key: header.key,
          value:
            options.redactSecrets && SENSITIVE_HEADER.test(header.key)
              ? "***REDACTED***"
              : transform(header.value),
          type: "text",
          ...(header.enabled === false ? { disabled: true } : {}),
        })),
      url: {
        raw: rawUrl,
        ...(query.length > 0 ? { query } : {}),
      },
      ...(request.description ? { description: request.description } : {}),
      ...(auth ? { auth } : {}),
      ...(requestBody(request.body, request.bodyType)
        ? { body: requestBody(request.body, request.bodyType) }
        : {}),
    },
    response: [],
  };
}

export function buildPostmanCollection(
  collection: CollectionItem,
  options: ExportOptions
): Record<string, unknown> {
  const env = options.environment;
  return {
    info: {
      _postman_id: collection.id,
      name: collection.name,
      ...(collection.description
        ? { description: collection.description }
        : {}),
      schema:
        "https://schema.getpostman.com/json/collection/v2.1.0/collection.json",
      updatedAt: new Date().toISOString(),
    },
    item: collection.requests.map((request) =>
      transformRequest(request, options)
    ),
    ...(options.includeEnvironment && env
      ? {
          variable: env.variables
            .filter((variable) => variable.key.trim().length > 0)
            .map((variable) => ({
              key: variable.key,
              value:
                options.redactSecrets && variable.secret
                  ? ""
                  : variable.value,
              type: variable.secret ? "secret" : "string",
              ...(variable.enabled ? {} : { disabled: true }),
              ...(options.redactSecrets && variable.secret
                ? { description: "Secret value omitted during export" }
                : variable.description
                ? { description: variable.description }
                : {}),
            })),
        }
      : {}),
  };
}

function redactEnvironment(
  environment: Environment,
  redact: boolean
): Environment {
  if (!redact) return environment;
  return {
    ...environment,
    variables: environment.variables.map((variable) =>
      variable.secret
        ? { ...variable, value: "" }
        : variable
    ),
  };
}

export function buildRelayExport(
  collection: CollectionItem,
  options: ExportOptions
): Record<string, unknown> {
  return {
    schema: "relay.collection.v1",
    exportedAt: new Date().toISOString(),
    options: {
      resolveReferences: options.resolveReferences,
      includeEnvironment: options.includeEnvironment,
      redactSecrets: options.redactSecrets,
    },
    collection,
    ...(options.includeEnvironment && options.environment
      ? {
          environment: redactEnvironment(
            options.environment,
            options.redactSecrets
          ),
        }
      : {}),
  };
}

export function buildCollectionExport(
  collection: CollectionItem,
  options: ExportOptions
): ExportResult {
  const payload =
    options.format === "postman"
      ? buildPostmanCollection(collection, options)
      : buildRelayExport(collection, options);

  const content = JSON.stringify(payload, null, 2);
  // Parse the exact bytes a consumer will read.
  JSON.parse(content);

  const warnings: string[] = [];
  const secretCount =
    options.environment?.variables.filter(
      (variable) => variable.secret && variable.enabled
    ).length ?? 0;

  if (options.resolveReferences) {
    warnings.push(
      "Environment expressions are resolved into exported URLs and headers."
    );
  }
  if (options.includeEnvironment && secretCount > 0 && !options.redactSecrets) {
    warnings.push(
      `${secretCount} secret variable${
        secretCount === 1 ? "" : "s"
      } will be written in plain text.`
    );
  }
  if (options.redactSecrets && secretCount > 0) {
    warnings.push(
      `${secretCount} secret value${secretCount === 1 ? "" : "s"} redacted from the export.`
    );
  }
  if (options.format === "postman") {
    warnings.push(
      "Relay models flat collections: Postman folders, scripts and collection-level auth are not produced."
    );
  }

  const stats: ExportStats = {
    collections: 1,
    requests: collection.requests.length,
    headers: collection.requests.reduce(
      (sum, request) =>
        sum + request.headers.filter((header) => header.key.trim()).length,
      0
    ),
    variables: options.includeEnvironment
      ? options.environment?.variables.filter((variable) => variable.key.trim())
          .length ?? 0
      : 0,
    bytes: new TextEncoder().encode(content).length,
  };

  return {
    filename: `${slugify(collection.name) || "collection"}.${
      options.format === "postman"
        ? "postman_collection"
        : "relay_collection"
    }.json`,
    mime: "application/json",
    content,
    stats,
    warnings,
  };
}

export function downloadTextFile(
  filename: string,
  content: string,
  mime = "application/json"
) {
  const blob = new Blob([content], { type: `${mime};charset=utf-8` });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function buildWorkspaceExport(
  collections: CollectionItem[],
  environments: Environment[],
  activeEnvironmentId: string,
  redactSecrets = true
): { filename: string; content: string } {
  const payload = {
    schema: "relay.workspace.v1",
    exportedAt: new Date().toISOString(),
    activeEnvironmentId,
    collections,
    environments: environments.map((environment) =>
      redactEnvironment(environment, redactSecrets)
    ),
  };
  return {
    filename: `relay-workspace-${new Date().toISOString().slice(0, 10)}.json`,
    content: JSON.stringify(payload, null, 2),
  };
}
