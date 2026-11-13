const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const ASSET_RE = /^[A-Z0-9][A-Z0-9-]{2,39}$/;

export function isUuid(value: string): boolean {
  return UUID_RE.test(value);
}

export function isAssetId(value: string): boolean {
  return ASSET_RE.test(value);
}

/** Only allow redirects to pages inside this app. */
export function safeNext(next: string | null | undefined): string | null {
  if (!next) return null;
  if (!next.startsWith("/") || next.startsWith("//") || next.includes("\\")) return null;
  return next;
}

/**
 * Cleans text typed into a search box before it goes into a PostgREST filter.
 * Commas, brackets and wildcards have special meaning there.
 */
export function cleanSearch(text: string): string {
  return text
    .replace(/[%,()*\\"'`;:]/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 60);
}

/** First value of a query-string parameter. */
export function first(value: string | string[] | undefined): string {
  return (Array.isArray(value) ? value[0] : value) ?? "";
}
