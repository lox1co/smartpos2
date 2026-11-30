import { parseScaled, toDecimalString } from './decimal';
import { assertSafeInt, mulDivRound } from './int';

/** Puntos básicos: 10000 = 100 % (1800 = 18 %). */
export const BP_SCALE = 10000;

interface Entry {
  fmt: Intl.NumberFormat;
  digits: number;
}

const cache = new Map<string, Entry>();

function entry(currency: string, locale: string): Entry {
  const key = `${locale}|${currency}`;
  const cached = cache.get(key);
  if (cached) return cached;
  const fmt = new Intl.NumberFormat(locale, { style: 'currency', currency });
  const created = { fmt, digits: fmt.resolvedOptions().maximumFractionDigits as number };
  cache.set(key, created);
  return created;
}

export function currencyDigits(currency: string): number {
  return entry(currency, 'en-US').digits;
}

export function formatMoney(minor: number, currency: string, locale: string): string {
  assertSafeInt('minor', minor);
  const { fmt, digits } = entry(currency, locale);
  return fmt.format(toDecimalString(minor, digits) as `${number}`);
}

/** Texto localizado -> unidades menores. null si es inválido o negativo. */
export function parseMoney(input: string, currency: string, locale: string): number | null {
  return parseScaled(input, locale, entry(currency, locale).digits);
}

export function percentOfBp(amount: number, bp: number): number {
  return mulDivRound(amount, bp, BP_SCALE);
}
