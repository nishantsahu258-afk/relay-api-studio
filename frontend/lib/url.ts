export interface QueryRow {
  key: string;
  value: string;
}

export interface SplitUrl {
  base: string;
  query: string;
  fragment: string;
}

export function splitUrl(raw: string): SplitUrl {
  const hashIndex = raw.indexOf("#");
  const fragment = hashIndex >= 0 ? raw.slice(hashIndex) : "";
  const withoutHash = hashIndex >= 0 ? raw.slice(0, hashIndex) : raw;
  const queryIndex = withoutHash.indexOf("?");
  const base = queryIndex >= 0 ? withoutHash.slice(0, queryIndex) : withoutHash;
  const query = queryIndex >= 0 ? withoutHash.slice(queryIndex + 1) : "";
  return { base, query, fragment };
}

export function parseQueryRows(raw: string): QueryRow[] {
  const { query } = splitUrl(raw);
  if (!query) return [];
  return query.split("&").map((part) => {
    if (!part) return { key: "", value: "" };
    const eq = part.indexOf("=");
    if (eq < 0) return { key: part, value: "" };
    return { key: part.slice(0, eq), value: part.slice(eq + 1) };
  });
}

export function buildUrl(base: string, rows: QueryRow[], fragment = ""): string {
  const cleaned = rows.filter((row) => row.key.trim().length > 0);
  const query = cleaned
    .map((row) =>
      row.value.length > 0 ? `${row.key}=${row.value}` : row.key
    )
    .join("&");
  return `${base}${query ? `?${query}` : ""}${fragment}`;
}

export function setQueryRows(raw: string, rows: QueryRow[]): string {
  const { base, fragment } = splitUrl(raw);
  return `${buildUrl(base, rows)}${fragment}`;
}

export function addQueryRow(raw: string, row: QueryRow): string {
  const rows = parseQueryRows(raw);
  return setQueryRows(raw, [...rows, row]);
}

export function updateQueryRow(
  raw: string,
  index: number,
  patch: Partial<QueryRow>
): string {
  const rows = parseQueryRows(raw);
  const next = rows.map((row, idx) =>
    idx === index ? { ...row, ...patch } : row
  );
  return setQueryRows(raw, next);
}

export function removeQueryRow(raw: string, index: number): string {
  const rows = parseQueryRows(raw);
  return setQueryRows(
    raw,
    rows.filter((_, idx) => idx !== index)
  );
}
