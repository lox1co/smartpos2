import { z } from 'zod';
import {
  BpSchema,
  CountrySchema,
  CurrencySchema,
  IdSchema,
  LocaleSchema,
  MinorSchema,
  plainText,
  SyncMetaSchema,
  TimezoneSchema,
} from './primitives';

/** Mismo dominio que `CashRoundingMode` de `@smartpos/core` (se verifica en test). */
export const CashRoundingModeSchema = z.enum(['NEAREST', 'DOWN']);

export const StoreSettingsSchema = z.object({
  country: CountrySchema,
  currency: CurrencySchema,
  locale: LocaleSchema,
  timezone: TimezoneSchema,
  pricesIncludeTax: z.boolean(),
  taxLabel: plainText(1, 20),
  defaultTaxRateId: IdSchema,
  cashRoundingMinor: MinorSchema,
  cashRoundingMode: CashRoundingModeSchema,
  allowNegativeStock: z.boolean(),
  variantsEnabled: z.boolean(),
  discountLimitCashierBp: BpSchema,
  returnWindowDays: z.int().min(0).max(365),
  adjustmentApprovalThreshold: MinorSchema,
  cashDifferenceThreshold: MinorSchema,
  receiptFooter: plainText(0, 500, { multiline: true }),
  receiptWidth: z.union([z.literal(58), z.literal(80)]),
});
export type StoreSettings = z.infer<typeof StoreSettingsSchema>;

export const StoreSchema = StoreSettingsSchema.extend({
  id: IdSchema,
  name: plainText(1, 120),
}).extend(SyncMetaSchema.shape);
export type Store = z.infer<typeof StoreSchema>;
