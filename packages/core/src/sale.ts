import { allocateProportional } from './allocation';
import { assertSafeInt, sumInts } from './int';
import { lineAmount } from './quantity';
import { calcLine, type LineResult, type LinesSummary, sumLines } from './tax';

export interface SaleLineInput {
  unitPrice: number;
  qtyMilli: number;
  lineDiscount: number;
  rateBp: number;
}

export interface CalcSaleInput {
  lines: readonly SaleLineInput[];
  globalDiscount: number;
  pricesIncludeTax: boolean;
}

export interface SaleLineResult extends LineResult {
  lineDiscount: number;
  globalDiscountShare: number;
}

export interface SaleCalc {
  lines: SaleLineResult[];
  totals: LinesSummary & { listTotal: number; lineDiscountTotal: number; globalDiscount: number };
}

/** Calcula líneas y totales; prorratea el descuento global (mayor residuo) antes del impuesto. */
export function calcSale(i: CalcSaleInput): SaleCalc {
  assertSafeInt('globalDiscount', i.globalDiscount, { min: 0 });
  const lists = i.lines.map((l) => lineAmount(l.unitPrice, l.qtyMilli));
  const weights = i.lines.map((l, idx) => {
    const weight = (lists[idx] as number) - l.lineDiscount;
    if (weight < 0)
      throw new RangeError(`línea ${idx + 1}: el descuento excede el importe de lista`);
    return weight;
  });
  const shares = allocateProportional(i.globalDiscount, weights);

  const lines = i.lines.map((l, idx): SaleLineResult => {
    const globalDiscountShare = shares[idx] as number;
    const r = calcLine({
      unitPrice: l.unitPrice,
      qtyMilli: l.qtyMilli,
      lineDiscount: l.lineDiscount,
      rateBp: l.rateBp,
      pricesIncludeTax: i.pricesIncludeTax,
      extraDiscount: globalDiscountShare,
    });
    return { ...r, lineDiscount: l.lineDiscount, globalDiscountShare };
  });

  return {
    lines,
    totals: {
      ...sumLines(lines),
      listTotal: sumInts('listTotal', lists),
      lineDiscountTotal: sumInts(
        'lineDiscountTotal',
        lines.map((l) => l.lineDiscount),
      ),
      globalDiscount: i.globalDiscount,
    },
  };
}
