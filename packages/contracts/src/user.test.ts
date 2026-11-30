import { describe, expect, it } from 'vitest';
import { RoleSchema, UserSummarySchema } from './user';

const id = (n: number) => `01890a5d-ac96-774b-bcce-${n.toString(16).padStart(12, '0')}`;

describe('RoleSchema', () => {
  it.each(['OWNER', 'ADMIN', 'MANAGER', 'CASHIER'])('acepta %s', (r) => {
    expect(RoleSchema.safeParse(r).success).toBe(true);
  });
  it('rechaza roles desconocidos', () => {
    expect(RoleSchema.safeParse('ROOT').success).toBe(false);
  });
});

describe('UserSummarySchema', () => {
  const user = {
    id: id(1),
    name: 'Ana',
    role: 'CASHIER',
    active: true,
    updatedAt: 1,
    deletedAt: null,
  };
  it('válido', () => expect(UserSummarySchema.safeParse(user).success).toBe(true));
  it('rol inválido', () => {
    expect(UserSummarySchema.safeParse({ ...user, role: 'ROOT' }).success).toBe(false);
  });
  it('nunca expone hash de PIN', () => {
    const parsed = UserSummarySchema.parse({ ...user, pinHash: 'secreto' });
    expect(parsed).not.toHaveProperty('pinHash');
  });
});
