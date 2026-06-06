/**
 * Helpers for the JSON-as-TEXT columns SQLite forces on us. Parsing is defensive:
 * a corrupt/legacy value falls back rather than throwing, so a single bad row can
 * never take down a list endpoint.
 */
export function parseJson<T>(value: string | null | undefined, fallback: T): T {
  if (value == null) return fallback;
  try {
    return JSON.parse(value) as T;
  } catch {
    return fallback;
  }
}

export function stringifyJson(value: unknown): string {
  return JSON.stringify(value);
}
