import { describe, expect, it } from 'vitest';
import { CustomerSchema } from './customer';

const id = (n: number) => `01890a5d-ac96-774b-bcce-${n.toString(16).padStart(12, '0')}`;
const customer = {
  id: id(1),
  name: 'María Pérez',
  documentType: 'DNI',
  documentNumber: '45678912',
  phone: '999888777',
  creditLimit: 50000,
  active: true,
  updatedAt: 1,
  deletedAt: null,
};

describe('CustomerSchema', () => {
  it('válido', () => expect(CustomerSchema.safeParse(customer).success).toBe(true));
  it('documento y teléfono opcionales', () => {
    const { documentType, documentNumber, phone, ...rest } = customer;
    expect(CustomerSchema.safeParse(rest).success).toBe(true);
  });
  it('creditLimit por defecto 0', () => {
    const { creditLimit, ...rest } = customer;
    expect(CustomerSchema.parse(rest).creditLimit).toBe(0);
  });
  it('creditLimit negativo o no entero inválido', () => {
    expect(CustomerSchema.safeParse({ ...customer, creditLimit: -1 }).success).toBe(false);
    expect(CustomerSchema.safeParse({ ...customer, creditLimit: 10.5 }).success).toBe(false);
  });
  it('nombre vacío inválido', () => {
    expect(CustomerSchema.safeParse({ ...customer, name: '' }).success).toBe(false);
  });
  it('nombre, teléfono y documento con caracteres de control inválidos', () => {
    expect(CustomerSchema.safeParse({ ...customer, name: 'Ma\u0000ría' }).success).toBe(false);
    expect(CustomerSchema.safeParse({ ...customer, phone: '999\n888' }).success).toBe(false);
    expect(
      CustomerSchema.safeParse({ ...customer, documentNumber: '4567\u001b8912' }).success,
    ).toBe(false);
  });
});
