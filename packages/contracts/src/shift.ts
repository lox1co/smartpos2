import { z } from 'zod';
import {
  ClientIdSchema,
  EpochMsSchema,
  IdSchema,
  MinorSchema,
  PositiveMinorSchema,
  ReasonTextSchema,
  SignedMinorSchema,
} from './primitives';

export const ShiftOpenedSchema = z.object({
  id: ClientIdSchema,
  registerId: IdSchema,
  userId: IdSchema,
  openingAmount: MinorSchema,
  openedAt: EpochMsSchema,
});
export type ShiftOpened = z.infer<typeof ShiftOpenedSchema>;

/** No valida `difference = countedCash - expectedCash`: el servidor recalcula. */
export const ShiftClosedSchema = z
  .object({
    shiftId: IdSchema,
    closedBy: IdSchema,
    closedAt: EpochMsSchema,
    expectedCash: MinorSchema,
    countedCash: MinorSchema,
    difference: SignedMinorSchema,
    note: ReasonTextSchema.optional(),
    approvedBy: IdSchema.optional(),
  })
  .refine((s) => s.difference === 0 || s.note !== undefined, {
    message: 'Una diferencia de caja requiere nota',
    path: ['note'],
  });
export type ShiftClosed = z.infer<typeof ShiftClosedSchema>;

export const CashMovementDirectionSchema = z.enum(['IN', 'OUT']);
export const CashMovementReasonSchema = z.enum([
  'SUPPLIER_PAYMENT',
  'EXPENSE',
  'WITHDRAWAL',
  'DEPOSIT',
  'OTHER',
]);

export const CashMovementSchema = z.object({
  id: ClientIdSchema,
  shiftId: IdSchema,
  direction: CashMovementDirectionSchema,
  reason: CashMovementReasonSchema,
  amount: PositiveMinorSchema,
  note: ReasonTextSchema.optional(),
  userId: IdSchema,
  approvedBy: IdSchema.optional(),
  at: EpochMsSchema,
});
export type CashMovement = z.infer<typeof CashMovementSchema>;
