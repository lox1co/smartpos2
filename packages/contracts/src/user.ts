import { z } from 'zod';
import { IdSchema, SyncMetaSchema } from './primitives';

export const RoleSchema = z.enum(['OWNER', 'ADMIN', 'MANAGER', 'CASHIER']);
export type Role = z.infer<typeof RoleSchema>;

/** Resumen público de un usuario. Nunca incluye hash de PIN ni contraseña. */
export const UserSummarySchema = z
  .object({
    id: IdSchema,
    name: z.string().trim().min(1).max(120),
    role: RoleSchema,
    active: z.boolean(),
  })
  .extend(SyncMetaSchema.shape);
export type UserSummary = z.infer<typeof UserSummarySchema>;
