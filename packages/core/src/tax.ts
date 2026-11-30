import { assertSafeInt, mulDivRound, sumInts } from './int';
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
  assertSafeInt('rateBp', i.rateBp, { min: 0 });
  if (i.rateBp > 10000) throw new RangeError('rateBp debe ser <= 10000');
  const extra = i.extraDiscount ?? 0;
  assertSafeInt('extraDiscount', extra, { min: 0 });

  const listAmount = lineAmount(i.unitPrice, i.qtyMilli);
  const discount = i.lineDiscount + extra;
  if (discount > listAmount) throw new RangeError('el descuento excede el importe de lista');
  const base = listAmount - discount;

  if (i.pricesIncludeTax) {
    const net = mulDivRound(base, 10000, 10000 + i.rateBp);
    return { listAmount, discount, base, net, tax: base - net, gross: base, rateBp: i.rateBp };
  }
  const tax = mulDivRound(base, i.rateBp, 10000);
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
  for (const l of lines) {
    const e = byRate.get(l.rateBp) ?? { rateBp: l.rateBp, net: 0, tax: 0, gross: 0 };
    e.net += l.net;
    e.tax += l.tax;
    e.gross += l.gross;
    byRate.set(l.rateBp, e);
  }
  return {
    subtotal: sumInts(
      'subtotal',
      lines.map((l) => l.net),
    ),
    taxTotal: sumInts(
      'taxTotal',
      lines.map((l) => l.tax),
    ),
    grossTotal: sumInts(
      'grossTotal',
      lines.map((l) => l.gross),
    ),
    discountTotal: sumInts(
      'discountTotal',
      lines.map((l) => l.discount),
    ),
    taxBreakdown: [...byRate.values()].sort((a, b) => b.rateBp - a.rateBp),
  };
}
