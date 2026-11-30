import { z } from 'zod';
import { IdSchema, MinorSchema, plainText, SyncMetaSchema } from './primitives';

export const CustomerSchema = z
  .object({
    id: IdSchema,
    name: plainText(1, 120),
    documentType: plainText(1, 20).optional(),
    documentNumber: plainText(1, 32).optional(),
    phone: plainText(1, 32).optional(),
    creditLimit: MinorSchema.default(0),
    active: z.boolean(),
  })
  .extend(SyncMetaSchema.shape);
export type Customer = z.infer<typeof CustomerSchema>;
