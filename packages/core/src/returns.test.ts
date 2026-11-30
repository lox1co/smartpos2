import { describe, expect, it } from 'vitest';
import { prorateReturnLine, returnableQty } from './returns';

const val = (r: ReturnType<typeof prorateReturnLine>) => {
  if (!r.ok) throw new Error(`esperaba ok, vino ${r.error}`);
  return r.value;
};

describe('returnableQty', () => {
  it('resta lo ya devuelto', () => {
    expect(returnableQty(3000, 2000)).toBe(1000);
    expect(returnableQty(3000, 0)).toBe(3000);
    expect(returnableQty(3000, 3000)).toBe(0);
  });
  it('devuelto > vendido es un estado corrupto: RangeError', () => {
    expect(() => returnableQty(1000, 2000)).toThrow(RangeError);
  });
});

describe('prorateReturnLine', () => {
  it('tres devoluciones de 1000 sobre 3000 suman exacto (método acumulado)', () => {
    const common = { soldQtyMilli: 3000, qtyMilli: 1000, net: 2542, gross: 3000 };
    const r1 = val(prorateReturnLine({ ...common, returnedBeforeMilli: 0 }));
    const r2 = val(prorateReturnLine({ ...common, returnedBeforeMilli: 1000 }));
    const r3 = val(prorateReturnLine({ ...common, returnedBeforeMilli: 2000 }));
    expect(r1).toEqual({ net: 847, tax: 153, gross: 1000 });
    expect(r2).toEqual({ net: 848, tax: 152, gross: 1000 });
    expect(r3).toEqual({ net: 847, tax: 153, gross: 1000 });
  });

  it('dos devoluciones parciales: 400 y luego 600 sobre 1000', () => {
    const common = { soldQtyMilli: 1000, net: 809, gross: 955 };
    const a = val(prorateReturnLine({ ...common, returnedBeforeMilli: 0, qtyMilli: 400 }));
    const b = val(prorateReturnLine({ ...common, returnedBeforeMilli: 400, qtyMilli: 600 }));
    expect(a).toEqual({ net: 324, tax: 58, gross: 382 });
    expect(b).toEqual({ net: 485, tax: 88, gross: 573 });
    expect(a.gross + b.gross).toBe(955);
    expect(a.net + b.net).toBe(809);
  });

  it('pesable: 125 + 125 sobre 250 (G 323)', () => {
    const common = { soldQtyMilli: 250, net: 274, gross: 323, qtyMilli: 125 };
    const a = val(prorateReturnLine({ ...common, returnedBeforeMilli: 0 }));
    const b = val(prorateReturnLine({ ...common, returnedBeforeMilli: 125 }));
    expect(a.gross).toBe(162);
    expect(b.gross).toBe(161);
  });

  it('excede lo devolvible: EXCEEDS_RETURNABLE', () => {
    expect(
      prorateReturnLine({
        soldQtyMilli: 3000,
        returnedBeforeMilli: 2000,
        qtyMilli: 1500,
        net: 2542,
        gross: 3000,
      }),
    ).toMatchObject({ ok: false, error: 'EXCEEDS_RETURNABLE' });
  });

  it('devolución total de una sola vez devuelve la línea completa', () => {
    const r = val(
      prorateReturnLine({
        soldQtyMilli: 3000,
        returnedBeforeMilli: 0,
        qtyMilli: 3000,
        net: 2542,
        gross: 3000,
      }),
    );
    expect(r).toEqual({ net: 2542, tax: 458, gross: 3000 });
  });

  describe('impuesto acumulado acotado (nunca negativo)', () => {
    it('G=4, N=3, S=5: la unidad del medio devuelve {0,0,0} (antes daba tax -1)', () => {
      const r = val(
        prorateReturnLine({
          soldQtyMilli: 5000,
          returnedBeforeMilli: 2000,
          qtyMilli: 1000,
          net: 3,
          gross: 4,
        }),
      );
      expect(r).toEqual({ net: 0, tax: 0, gross: 0 });
    });

    it('G=4, N=3, S=5000: cinco devoluciones de 1000', () => {
      const parts = [0, 1000, 2000, 3000, 4000].map((prev) =>
        val(
          prorateReturnLine({
            soldQtyMilli: 5000,
            returnedBeforeMilli: prev,
            qtyMilli: 1000,
            net: 3,
            gross: 4,
          }),
        ),
      );
      expect(parts.map((p) => p.gross)).toEqual([1, 1, 0, 1, 1]);
      expect(parts.map((p) => p.tax)).toEqual([0, 1, 0, 0, 0]);
      expect(parts.map((p) => p.net)).toEqual([1, 0, 0, 1, 1]);
      expect(parts.reduce((s, p) => s + p.gross, 0)).toBe(4);
      expect(parts.reduce((s, p) => s + p.tax, 0)).toBe(1);
      expect(parts.reduce((s, p) => s + p.net, 0)).toBe(3);
    });

    it('G=0 (línea gratis): todo en cero', () => {
      const r = val(
        prorateReturnLine({
          soldQtyMilli: 1000,
          returnedBeforeMilli: 0,
          qtyMilli: 500,
          net: 0,
          gross: 0,
        }),
      );
      expect(r).toEqual({ net: 0, tax: 0, gross: 0 });
    });

    it('net > gross es un dato corrupto: RangeError', () => {
      expect(() =>
        prorateReturnLine({
          soldQtyMilli: 1000,
          returnedBeforeMilli: 0,
          qtyMilli: 500,
          net: 11,
          gross: 10,
        }),
      ).toThrow(RangeError);
    });
  });
});
