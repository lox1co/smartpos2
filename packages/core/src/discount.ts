import { assertSafeInt, mulDivRound } from './int';

export function discountFromBp(amount: number, bp: number): number {
  return mulDivRound(amount, bp, 10000);
}

/** discount/listAmount > limitBp/10000, sin división (exacto). */
export function exceedsDiscountLimit(i: {
  listAmount: number;
  discount: number;
  limitBp: number;
}): boolean {
  assertSafeInt('listAmount', i.listAmount, { min: 0 });
  assertSafeInt('discount', i.discount, { min: 0 });
  assertSafeInt('limitBp', i.limitBp, { min: 0 });
  return BigInt(i.discount) * 10000n > BigInt(i.listAmount) * BigInt(i.limitBp);
}
