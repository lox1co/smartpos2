import { z } from 'zod';
import { IdSchema, MinorSchema, SyncMetaSchema } from './primitives';

export const CustomerSchema = z
  .object({
    id: IdSchema,
    name: z.string().trim().min(1).max(120),
    documentType: z.string().min(1).max(20).optional(),
    documentNumber: z.string().min(1).max(32).optional(),
    phone: z.string().min(1).max(32).optional(),
    creditLimit: MinorSchema.default(0),
    active: z.boolean(),
  })
  .extend(SyncMetaSchema.shape);
export type Customer = z.infer<typeof CustomerSchema>;
