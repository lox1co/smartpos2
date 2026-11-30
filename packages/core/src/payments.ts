import { assertSafeInt, sumInts } from './int';
import { err, ok, type Result } from './result';

export interface TenderInput {
  cash: boolean;
  /** Para efectivo: monto entregado. */
  amount: number;
}

export interface SettledPayment {
  cash: boolean;
  amount: number;
  tendered?: number;
  change?: number;
}

export type SettleError = 'INSUFFICIENT' | 'NON_CASH_OVERPAY' | 'MULTIPLE_CASH' | 'EMPTY';

/**
 * Liquida los pagos contra el total: Σ amount === total. Los no-efectivo van primero;
 * el efectivo cubre el resto y genera el vuelto. Una sola línea de efectivo (D9).
 */
export function settlePayments(
  total: number,
  tenders: readonly TenderInput[],
): Result<{ payments: SettledPayment[]; change: number }, SettleError> {
  assertSafeInt('total', total, { min: 0 });
  for (const t of tenders) assertSafeInt('amount', t.amount, { min: 0 });
  if (tenders.length === 0) return err('EMPTY');

  const cashTenders = tenders.filter((t) => t.cash);
  if (cashTenders.length > 1) return err('MULTIPLE_CASH');

  const nonCash = tenders.filter((t) => !t.cash);
  const nonCashSum = sumInts(
    'amount',
    nonCash.map((t) => t.amount),
  );
  const cash = cashTenders[0];
  // Los no-efectivo no pueden exceder el total ni cubrirlo ya si además se entrega efectivo.
  if (nonCashSum > total || (cash && nonCashSum === total)) {
    return err('NON_CASH_OVERPAY', { excess: nonCashSum - total });
  }

  const payments: SettledPayment[] = nonCash.map((t) => ({ cash: false, amount: t.amount }));
  const due = total - nonCashSum;
  if (!cash) {
    if (due > 0) return err('INSUFFICIENT', { missing: due });
    return ok({ payments, change: 0 });
  }
  if (cash.amount < due) return err('INSUFFICIENT', { missing: due - cash.amount });
  const change = cash.amount - due;
  payments.push({ cash: true, amount: due, tendered: cash.amount, change });
  return ok({ payments, change });
}
