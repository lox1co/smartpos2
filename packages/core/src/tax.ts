import { assertSafeInt, mulDivRound, sumInts } from './int';
import { BP_SCALE } from './money';
import { lineAmount } from './quantity';

export interface CalcLineInput {
  unitPrice: number;
  qtyMilli: number;
  lineDiscount: number;
  rateBp: number;
  pricesIncludeTax: boolean;
  /** Parte del descuento global ya prorrateada a esta línea (uso de calcSale). */
  extraDiscount?: number;
}

export interface LineResult {
  listAmount: number;
  discount: number;
  base: number;
  net: number;
  tax: number;
  gross: number;
  rateBp: number;
}

export function calcLine(i: CalcLineInput): LineResult {
  assertSafeInt('unitPrice', i.unitPrice, { min: 0 });
  assertSafeInt('qtyMilli', i.qtyMilli, { min: 0 });
  assertSafeInt('lineDiscount', i.lineDiscount, { min: 0 });
  assertSafeInt('rateBp', i.rateBp, { min: 0, max: BP_SCALE });
  const extra = i.extraDiscount ?? 0;
  assertSafeInt('extraDiscount', extra, { min: 0 });

  const listAmount = lineAmount(i.unitPrice, i.qtyMilli);
  const discount = i.lineDiscount + extra;
  if (discount > listAmount) throw new RangeError('el descuento excede el importe de lista');
  const base = listAmount - discount;

  if (i.pricesIncludeTax) {
    const net = mulDivRound(base, BP_SCALE, BP_SCALE + i.rateBp);
    return { listAmount, discount, base, net, tax: base - net, gross: base, rateBp: i.rateBp };
  }
  const tax = mulDivRound(base, i.rateBp, BP_SCALE);
  return { listAmount, discount, base, net: base, tax, gross: base + tax, rateBp: i.rateBp };
}

export interface TaxBreakdownEntry {
  rateBp: number;
  net: number;
  tax: number;
  gross: number;
}

export interface LinesSummary {
  subtotal: number;
  taxTotal: number;
  grossTotal: number;
  discountTotal: number;
  taxBreakdown: TaxBreakdownEntry[];
}

export function sumLines(lines: readonly LineResult[]): LinesSummary {
  const byRate = new Map<number, TaxBreakdownEntry>();
  let subtotal = 0;
  let taxTotal = 0;
  let grossTotal = 0;
  let discountTotal = 0;
  for (const l of lines) {
    subtotal += l.net;
    taxTotal += l.tax;
    grossTotal += l.gross;
    discountTotal += l.discount;
    const e = byRate.get(l.rateBp) ?? { rateBp: l.rateBp, net: 0, tax: 0, gross: 0 };
    e.net += l.net;
    e.tax += l.tax;
    e.gross += l.gross;
    byRate.set(l.rateBp, e);
  }
  assertSafeInt('subtotal', subtotal);
  assertSafeInt('taxTotal', taxTotal);
  assertSafeInt('grossTotal', grossTotal);
  assertSafeInt('discountTotal', discountTotal);
  return {
    subtotal,
    taxTotal,
    grossTotal,
    discountTotal,
    taxBreakdown: [...byRate.values()].sort((a, b) => b.rateBp - a.rateBp),
  };
}
