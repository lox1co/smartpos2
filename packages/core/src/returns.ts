import { assertSafeInt, mulDivRound } from './int';
import { err, ok, type Result } from './result';

export function returnableQty(soldQtyMilli: number, returnedQtyMilli: number): number {
  assertSafeInt('soldQtyMilli', soldQtyMilli, { min: 0 });
  assertSafeInt('returnedQtyMilli', returnedQtyMilli, { min: 0 });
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
 * Prorrateo acumulado: parte_k = round(T*(prev+q)/S) - round(T*prev/S), para net y gross.
 * Las devoluciones sucesivas suman exactamente la línea original.
 */
export function prorateReturnLine(
  i: ProrateReturnInput,
): Result<{ net: number; tax: number; gross: number }, 'EXCEEDS_RETURNABLE'> {
  assertSafeInt('soldQtyMilli', i.soldQtyMilli, { min: 1 });
  assertSafeInt('returnedBeforeMilli', i.returnedBeforeMilli, { min: 0 });
  assertSafeInt('qtyMilli', i.qtyMilli, { min: 1 });
  assertSafeInt('net', i.net, { min: 0 });
  assertSafeInt('gross', i.gross, { min: 0 });
  const available = returnableQty(i.soldQtyMilli, i.returnedBeforeMilli);
  if (i.qtyMilli > available) return err('EXCEEDS_RETURNABLE', { returnable: available });
  const upTo = i.returnedBeforeMilli + i.qtyMilli;
  const part = (total: number) =>
    mulDivRound(total, upTo, i.soldQtyMilli) -
    mulDivRound(total, i.returnedBeforeMilli, i.soldQtyMilli);
  const net = part(i.net);
  const gross = part(i.gross);
  return ok({ net, tax: gross - net, gross });
}
