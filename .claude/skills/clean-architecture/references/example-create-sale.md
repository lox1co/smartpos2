# Ejemplo: módulo checkout (móvil)

```
apps/mobile/src/modules/checkout/
  domain/        sale.ts (entidad Sale, invariantes) · ports.ts (SaleRepository, IdGenerator, Clock)
  application/   create-sale.ts · create-sale.test.ts (fakes)
  infrastructure/drizzle-sale.repository.ts · uuid7-id.generator.ts · system-clock.ts
  presentation/  use-checkout.ts (hook) · CheckoutPanel.tsx
```

```ts
// domain/sale.ts
import { calcLine, sumLines } from '@pos/core';
export interface SaleDraft { items: { productId: string; unitPrice: number; qty: number; taxRateBp: number }[]; pricesIncludeTax: boolean; currency: string }
export function totalsOf(d: SaleDraft) {
  const lines = d.items.map((i) => calcLine({ ...i, rateBp: i.taxRateBp, pricesIncludeTax: d.pricesIncludeTax }));
  return { lines, ...sumLines(lines) };
}

// application/create-sale.ts
export class CreateSale {
  constructor(private repo: SaleRepository, private ids: IdGenerator, private clock: Clock) {}
  async execute(cmd: { draft: SaleDraft; payments: Payment[] }) {
    const t = totalsOf(cmd.draft);
    if (cmd.payments.reduce((a, p) => a + p.amount, 0) < t.gross) throw new DomainError('PAYMENT_INSUFFICIENT');
    const sale = { id: this.ids.next(), createdAt: this.clock.now(), ...cmd.draft, ...t, payments: cmd.payments };
    await this.repo.save(sale, { id: this.ids.next(), type: 'SALE_CREATED', payload: sale }); // una transacción en infra
    return sale.id;
  }
}

// application/create-sale.test.ts (sin BD)
const repo = new InMemorySaleRepository();
const uc = new CreateSale(repo, new SeqIds(), new FixedClock(1));
await uc.execute({ draft, payments: [{ method: 'CASH', amount: 1180 }] });
expect(repo.outbox).toHaveLength(1);
```
Composición: `src/app/container.ts` crea `new CreateSale(new DrizzleSaleRepository(db), new Uuid7(), new SystemClock())`; el hook `use-checkout` lo obtiene del contenedor.
