export type Result<T, E extends string> =
  | { ok: true; value: T }
  | { ok: false; error: E; detail?: Record<string, number> };

export function ok<T>(value: T): { ok: true; value: T } {
  return { ok: true, value };
}

export function err<E extends string>(
  error: E,
  detail?: Record<string, number>,
): { ok: false; error: E; detail?: Record<string, number> } {
  return detail === undefined ? { ok: false, error } : { ok: false, error, detail };
}
