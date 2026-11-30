import { assertSafeInt, mulDivRound } from './int';
import { err, ok, type Result } from './result';

/** Cantidad aún devolvible. Devuelto > vendido es un estado corrupto (RangeError). */
export function returnableQty(soldQtyMilli: number, returnedQtyMilli: number): number {
  assertSafeInt('soldQtyMilli', soldQtyMilli, { min: 0 });
  assertSafeInt('returnedQtyMilli', returnedQtyMilli, { min: 0, max: soldQtyMilli });
  return soldQtyMilli - returnedQtyMilli;
}

export interface ProrateReturnInput {
  soldQtyMilli: number;
  returnedBeforeMilli: number;
  qtyMilli: number;
  net: number;
  gross: number;
}

/**
 * Prorrateo acumulado (D7). Con T = gross - net:
 *   Gc(x) = round(G*x/S);  Tc(x) = G === 0 ? 0 : round(T*Gc(x)/G)
 *   gross_k = Gc(prev+q) - Gc(prev);  tax_k = Tc(prev+q) - Tc(prev);  net_k = gross_k - tax_k
 * Garantiza 0 <= tax_k <= gross_k y que las devoluciones sucesivas suman exactamente la línea.
 */
export function prorateReturnLine(
  i: ProrateReturnInput,
): Result<{ net: number; tax: number; gross: number }, 'EXCEEDS_RETURNABLE'> {
  assertSafeInt('soldQtyMilli', i.soldQtyMilli, { min: 1 });
  assertSafeInt('returnedBeforeMilli', i.returnedBeforeMilli, { min: 0 });
  assertSafeInt('qtyMilli', i.qtyMilli, { min: 1 });
  assertSafeInt('gross', i.gross, { min: 0 });
  assertSafeInt('net', i.net, { min: 0, max: i.gross });
  const available = returnableQty(i.soldQtyMilli, i.returnedBeforeMilli);
  if (i.qtyMilli > available) return err('EXCEEDS_RETURNABLE', { returnable: available });

  const taxTotal = i.gross - i.net;
  const grossUpTo = (x: number) => mulDivRound(i.gross, x, i.soldQtyMilli);
  const taxUpTo = (x: number) => (i.gross === 0 ? 0 : mulDivRound(taxTotal, grossUpTo(x), i.gross));
  const upTo = i.returnedBeforeMilli + i.qtyMilli;
  const gross = grossUpTo(upTo) - grossUpTo(i.returnedBeforeMilli);
  const tax = taxUpTo(upTo) - taxUpTo(i.returnedBeforeMilli);
  return ok({ net: gross - tax, tax, gross });
}
