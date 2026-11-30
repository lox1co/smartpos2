import { parseScaled } from './decimal';
import { assertSafeInt, mulDivRound, toDecimalString } from './int';

export const QTY_SCALE = 1000;

export function lineAmount(unitPrice: number, qtyMilli: number): number {
  return mulDivRound(unitPrice, qtyMilli, QTY_SCALE);
}

const cache = new Map<string, Intl.NumberFormat>();

export function formatQty(
  qtyMilli: number,
  locale: string,
  opts?: { minFractionDigits?: 0 | 3 },
): string {
  assertSafeInt('qtyMilli', qtyMilli);
  const min = opts?.minFractionDigits ?? 0;
  const key = `${locale}|${min}`;
  let fmt = cache.get(key);
  if (!fmt) {
    fmt = new Intl.NumberFormat(locale, { minimumFractionDigits: min, maximumFractionDigits: 3 });
    cache.set(key, fmt);
  }
  return fmt.format(toDecimalString(qtyMilli, 3) as `${number}`);
}

/** Texto localizado -> milésimas (máx. 3 decimales). null si es inválido. */
export function parseQtyMilli(input: string, locale: string): number | null {
  return parseScaled(input, locale, 3);
}
