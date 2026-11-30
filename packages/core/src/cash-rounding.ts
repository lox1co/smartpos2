import { assertSafeInt } from './int';

export type CashRoundingMode = 'NEAREST' | 'DOWN';

export interface RoundedTotal {
  total: number;
  roundingAdjustment: number;
}

/** El redondeo en efectivo solo aplica si hay pagos y todos son efectivo. */
export function cashRoundingApplies(payments: readonly { cash: boolean }[]): boolean {
  return payments.length > 0 && payments.every((p) => p.cash);
}

export function applyCashRounding(
  total: number,
  incrementMinor: number,
  mode: CashRoundingMode,
): RoundedTotal {
  assertSafeInt('total', total, { min: 0 });
  assertSafeInt('incrementMinor', incrementMinor, { min: 0 });
  if (incrementMinor === 0) return { total, roundingAdjustment: 0 };
  const r = total % incrementMinor;
  const roundUp = mode === 'NEAREST' && r >= incrementMinor - r;
  const rounded = total - r + (roundUp ? incrementMinor : 0);
  // Un total positivo nunca baja a 0.
  if (rounded === 0) return { total, roundingAdjustment: 0 };
  return { total: rounded, roundingAdjustment: rounded - total };
}

export function finalizeTotal(
  grossTotal: number,
  opts: { incrementMinor: number; mode: CashRoundingMode; allCash: boolean },
): RoundedTotal {
  if (!opts.allCash) return { total: grossTotal, roundingAdjustment: 0 };
  return applyCashRounding(grossTotal, opts.incrementMinor, opts.mode);
}
