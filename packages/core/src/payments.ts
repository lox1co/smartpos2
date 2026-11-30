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

export type SettleError =
  | 'INSUFFICIENT'
  | 'NON_CASH_OVERPAY'
  | 'CASH_NOT_NEEDED'
  | 'MULTIPLE_CASH'
  | 'NOTHING_DUE'
  | 'EMPTY';

/**
 * Liquida los pagos contra el total: Σ amount === total. Los no-efectivo van primero;
 * el efectivo cubre el resto y genera el vuelto. Una sola línea de efectivo (D9).
 * Total 0 solo admite cero pagos.
 */
export function settlePayments(
  total: number,
  tenders: readonly TenderInput[],
): Result<{ payments: SettledPayment[]; change: number }, SettleError> {
  assertSafeInt('total', total, { min: 0 });
  for (const t of tenders) assertSafeInt('amount', t.amount, { min: 0 });
  if (total === 0) {
    return tenders.length === 0 ? ok({ payments: [], change: 0 }) : err('NOTHING_DUE');
  }
  if (tenders.length === 0) return err('EMPTY');

  const cashTenders = tenders.filter((t) => t.cash);
  if (cashTenders.length > 1) return err('MULTIPLE_CASH');

  const nonCash = tenders.filter((t) => !t.cash);
  const nonCashSum = sumInts(
    'amount',
    nonCash.map((t) => t.amount),
  );
  const cash = cashTenders[0];
  if (nonCashSum > total) return err('NON_CASH_OVERPAY', { excess: nonCashSum - total });
  if (cash && nonCashSum === total) return err('CASH_NOT_NEEDED');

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

export interface SettlementPaymentInput {
  cash: boolean;
  amount: number;
  tendered?: number;
  change?: number;
}

export type SettlementIssue =
  | 'SUM_MISMATCH'
  | 'NON_CASH_OVERPAY'
  | 'MULTIPLE_CASH'
  | 'CHANGE_MISMATCH';

/**
 * Incidencias de pagos ya registrados (los recibe el servidor). Orden fijo. Si no está vacía,
 * el servidor acepta la venta y la marca PAYMENT_MISMATCH.
 */
export function settlementIssues(
  total: number,
  payments: readonly SettlementPaymentInput[],
): SettlementIssue[] {
  assertSafeInt('total', total, { min: 0 });
  for (const p of payments) {
    assertSafeInt('amount', p.amount, { min: 0 });
    if (p.tendered !== undefined) assertSafeInt('tendered', p.tendered, { min: 0 });
    if (p.change !== undefined) assertSafeInt('change', p.change, { min: 0 });
  }
  const issues: SettlementIssue[] = [];
  const sum = sumInts(
    'amount',
    payments.map((p) => p.amount),
  );
  const nonCashSum = sumInts(
    'amount',
    payments.filter((p) => !p.cash).map((p) => p.amount),
  );
  if (sum !== total) issues.push('SUM_MISMATCH');
  if (nonCashSum > total) issues.push('NON_CASH_OVERPAY');
  if (payments.filter((p) => p.cash).length > 1) issues.push('MULTIPLE_CASH');
  const badChange = payments.some(
    (p) =>
      p.cash &&
      p.tendered !== undefined &&
      p.change !== undefined &&
      p.tendered - p.change !== p.amount,
  );
  if (badChange) issues.push('CHANGE_MISMATCH');
  return issues;
}
