import type { CashRoundingMode } from '@smartpos/core';
import { describe, expect, expectTypeOf, it } from 'vitest';
import { StoreSchema, type StoreSettings, StoreSettingsSchema } from './settings';

const id = (n: number) => `01890a5d-ac96-774b-bcce-${n.toString(16).padStart(12, '0')}`;

const settings = {
  country: 'PE',
  currency: 'PEN',
  locale: 'es-PE',
  timezone: 'America/Lima',
  pricesIncludeTax: true,
  taxLabel: 'IGV',
  defaultTaxRateId: id(1),
  cashRoundingMinor: 10,
  cashRoundingMode: 'DOWN',
  allowNegativeStock: false,
  variantsEnabled: false,
  discountLimitCashierBp: 500,
  returnWindowDays: 7,
  adjustmentApprovalThreshold: 10000,
  cashDifferenceThreshold: 500,
  receiptFooter: 'Gracias',
  receiptWidth: 80,
};

describe('StoreSettingsSchema', () => {
  it('acepta un fixture válido', () => {
    expect(StoreSettingsSchema.safeParse(settings).success).toBe(true);
  });
  it('cashRoundingMode: NEAREST o DOWN', () => {
    expect(
      StoreSettingsSchema.safeParse({ ...settings, cashRoundingMode: 'NEAREST' }).success,
    ).toBe(true);
    expect(StoreSettingsSchema.safeParse({ ...settings, cashRoundingMode: 'UP' }).success).toBe(
      false,
    );
  });
  it('discountLimitCashierBp 0..10000', () => {
    expect(
      StoreSettingsSchema.safeParse({ ...settings, discountLimitCashierBp: 10001 }).success,
    ).toBe(false);
    expect(StoreSettingsSchema.safeParse({ ...settings, discountLimitCashierBp: 0 }).success).toBe(
      true,
    );
  });
  it('receiptWidth solo 58 u 80', () => {
    expect(StoreSettingsSchema.safeParse({ ...settings, receiptWidth: 58 }).success).toBe(true);
    expect(StoreSettingsSchema.safeParse({ ...settings, receiptWidth: 70 }).success).toBe(false);
  });
  it('returnWindowDays 0..365', () => {
    expect(StoreSettingsSchema.safeParse({ ...settings, returnWindowDays: 366 }).success).toBe(
      false,
    );
    expect(StoreSettingsSchema.safeParse({ ...settings, returnWindowDays: -1 }).success).toBe(
      false,
    );
  });
  it('receiptFooter máximo 500', () => {
    expect(
      StoreSettingsSchema.safeParse({ ...settings, receiptFooter: 'x'.repeat(501) }).success,
    ).toBe(false);
  });
  it('receiptFooter admite saltos de línea pero no otros caracteres de control', () => {
    expect(
      StoreSettingsSchema.safeParse({ ...settings, receiptFooter: 'Gracias\nVuelva pronto' })
        .success,
    ).toBe(true);
    expect(
      StoreSettingsSchema.safeParse({ ...settings, receiptFooter: 'Gracias\u0000' }).success,
    ).toBe(false);
    expect(
      StoreSettingsSchema.safeParse({ ...settings, receiptFooter: '\u001b@Gracias' }).success,
    ).toBe(false);
  });
  it('taxLabel sin caracteres de control', () => {
    expect(StoreSettingsSchema.safeParse({ ...settings, taxLabel: 'IG\nV' }).success).toBe(false);
  });
  it('cashRoundingMinor y umbrales: enteros no negativos', () => {
    expect(StoreSettingsSchema.safeParse({ ...settings, cashRoundingMinor: 0.5 }).success).toBe(
      false,
    );
    expect(
      StoreSettingsSchema.safeParse({ ...settings, adjustmentApprovalThreshold: -1 }).success,
    ).toBe(false);
  });
  it('moneda inválida', () => {
    expect(StoreSettingsSchema.safeParse({ ...settings, currency: 'pen' }).success).toBe(false);
  });
  it('cashRoundingMode coincide con el tipo de core', () => {
    expectTypeOf<StoreSettings['cashRoundingMode']>().toEqualTypeOf<CashRoundingMode>();
  });
});

describe('StoreSchema', () => {
  it('settings + id, name y SyncMeta', () => {
    const store = { id: id(2), name: 'Bodega Central', ...settings, updatedAt: 1, deletedAt: null };
    expect(StoreSchema.safeParse(store).success).toBe(true);
    expect(StoreSchema.safeParse({ ...store, name: undefined }).success).toBe(false);
  });
});
