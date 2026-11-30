/** Parseo de decimales localizados sin float (interno). */

interface Separators {
  decimal: string;
  group: string;
  /** ^(entero con grupos opcionales)(decimal)(dígitos)$ */
  pattern: RegExp;
}

const separatorCache = new Map<string, Separators>();

const escapeRe = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

function separatorsFor(locale: string): Separators {
  const cached = separatorCache.get(locale);
  if (cached) return cached;
  const parts = new Intl.NumberFormat(locale, { useGrouping: true }).formatToParts(1234567.5);
  const value = (type: string) => (parts.find((p) => p.type === type) as { value: string }).value;
  const decimal = value('decimal');
  const group = value('group');
  const pattern = new RegExp(
    `^(\\d+|\\d{1,3}(?:${escapeRe(group)}\\d{3})+)${escapeRe(decimal)}(\\d*)$`,
  );
  const seps = { decimal, group, pattern };
  separatorCache.set(locale, seps);
  return seps;
}

const WHITESPACE = /[\s  ]/g;

/**
 * Convierte "1.234,56" (según locale) a entero escalado por 10^digits.
 * null si es inválido, negativo o tiene demasiados decimales.
 */
export function parseScaled(input: string, locale: string, digits: number): number | null {
  const { decimal, group, pattern } = separatorsFor(locale);
  const s = input.replace(WHITESPACE, '');
  const m = pattern.exec(s.includes(decimal) ? s : s + decimal);
  if (!m) return null;
  const frac = m[2] as string;
  const n = Number((m[1] as string).replaceAll(group, '') + frac.padEnd(digits, '0'));
  return frac.length > digits || !Number.isSafeInteger(n) ? null : n;
}
