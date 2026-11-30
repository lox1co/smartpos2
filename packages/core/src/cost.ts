import { assertSafeInt, roundDivBig } from './int';

export interface CostInput {
  stockQtyMilli: number;
  avgCost: number;
  inQtyMilli: number;
  inUnitCost: number;
}

/**
 * Costo promedio ponderado en unidades menores (neto de impuesto).
 * Con stock <= 0 el costo se reinicia al de la entrada (D6).
 */
export function weightedAverageCost(i: CostInput): number {
  assertSafeInt('stockQtyMilli', i.stockQtyMilli);
  assertSafeInt('avgCost', i.avgCost, { min: 0 });
  assertSafeInt('inQtyMilli', i.inQtyMilli, { min: 1 });
  assertSafeInt('inUnitCost', i.inUnitCost, { min: 0 });
  if (i.stockQtyMilli <= 0) return i.inUnitCost;
  const num =
    BigInt(i.stockQtyMilli) * BigInt(i.avgCost) + BigInt(i.inQtyMilli) * BigInt(i.inUnitCost);
  return roundDivBig(num, BigInt(i.stockQtyMilli) + BigInt(i.inQtyMilli));
}
