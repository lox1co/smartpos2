# Handoff — Fase 1: `packages/core` y `packages/contracts` (TDD)

Rama: `feature/core-contracts` (base `develop` @ `1663f31`).

## Objetivo
- core: dinero (Intl), cantidades en milésimas, impuestos (incluido/no incluido), descuentos prorrateados, redondeo en efectivo, costo promedio ponderado.
- contracts (Zod): config regional (incl. `variantsEnabled`), producto y variante, venta (con `flags`/`TOTAL_MISMATCH`), pagos, devolución, crédito, ajuste, conteo, compra, turno, eventos de sync, `Page<T>`, `PullResponse`.
- Casos: PEN 18 % incluido/no incluido, CLP sin decimales, tasa 0, pesables, descuento global prorrateado, redondeo, pagos mixtos, devoluciones parciales.

## Listo cuando
Cobertura de core > 95 % y contratos consumibles como TS directo (sin paso de build).

## Plan del architect (VERDICT: APPROVE, sujeto a decisiones D1–D12)

### 0. Dependencias
- `core` no importa nada (solo `Intl`/`BigInt` del runtime). `contracts` solo `zod`; sus tests pueden importar `@smartpos/core` (comprobar con `expectTypeOf` que `CashRoundingMode` coincide).
- core no conoce `PaymentKind`: recibe `{ cash: boolean }`.
- **Los contratos validan forma y rangos, nunca aritmética de totales** (un `SALE_CREATED` que no cuadra debe pasar Zod para que el servidor lo marque `TOTAL_MISMATCH`; POLICIES §2).
- TS directo: `exports: { ".": "./src/index.ts" }`, imports relativos sin extensión, `import type`, sin enums TS ni namespaces (`as const` + `z.enum`).

### 1. Archivos y API
**packages/core/src**: `int.ts` (interno, no reexportado), `result.ts`, `money.ts`, `quantity.ts`, `allocation.ts`, `discount.ts`, `tax.ts`, `sale.ts`, `cash-rounding.ts`, `payments.ts`, `cost.ts`, `returns.ts`, `version.ts`, `index.ts`; un `*.test.ts` por archivo + `tax.parity.test.ts` + `allocation.property.test.ts`; `packages/core/vitest.config.ts`.

```ts
// int.ts
assertSafeInt(name: string, v: number, opts?: { min?: number }): void        // RangeError
mulDivRound(a, b, d): number   // round(a*b/d) half-up alejado de cero, exacto (number si a*b es safe, si no BigInt); d > 0
mulDivFloor(a, b, d): number
divRoundHalfUp(n, d): number
// result.ts
type Result<T, E extends string> = { ok: true; value: T } | { ok: false; error: E; detail?: Record<string, number> }
// money.ts (caché de Intl.NumberFormat por `${locale}|${currency}`)
currencyDigits(currency): number                       // resolvedOptions().maximumFractionDigits
formatMoney(minor, currency, locale): string
parseMoney(input, currency, locale): number | null     // sin parseFloat; null si inválido/negativo/demasiados decimales
percentOfBp(amount, bp): number                        // mulDivRound(amount, bp, 10000)
// quantity.ts
QTY_SCALE = 1000
lineAmount(unitPrice, qtyMilli): number                // mulDivRound(unitPrice, qtyMilli, 1000)
formatQty(qtyMilli, locale, opts?: { minFractionDigits?: 0 | 3 }): string
parseQtyMilli(input, locale): number | null            // máx. 3 decimales
// allocation.ts — mayor residuo (Hamilton); empate → índice menor; Σ === total
allocateProportional(total, weights: readonly number[]): number[]  // RangeError si total > W, W=0 con total>0, pesos negativos
// discount.ts
discountFromBp(amount, bp): number
exceedsDiscountLimit({ listAmount, discount, limitBp }): boolean    // discount*10000 > listAmount*limitBp
// tax.ts
interface CalcLineInput { unitPrice; qtyMilli; lineDiscount; rateBp; pricesIncludeTax: boolean }
interface LineResult { listAmount; discount; base; net; tax; gross; rateBp }
calcLine(i): LineResult
interface LinesSummary { subtotal; taxTotal; grossTotal; discountTotal; taxBreakdown: {rateBp; net; tax; gross}[] /* rateBp desc */ }
sumLines(lines): LinesSummary
// sale.ts
interface SaleLineInput { unitPrice; qtyMilli; lineDiscount; rateBp }
interface CalcSaleInput { lines; globalDiscount; pricesIncludeTax }
interface SaleLineResult extends LineResult { lineDiscount; globalDiscountShare }
interface SaleCalc { lines: SaleLineResult[]; totals: LinesSummary & { listTotal; lineDiscountTotal; globalDiscount } }
calcSale(i): SaleCalc                                  // pesos del prorrateo = listAmount - lineDiscount
// cash-rounding.ts
type CashRoundingMode = 'NEAREST' | 'DOWN'
cashRoundingApplies(payments: { cash: boolean }[]): boolean   // ≥1 pago y todos cash
applyCashRounding(total, incrementMinor, mode): { total; roundingAdjustment }
finalizeTotal(grossTotal, { incrementMinor, mode, allCash }): { total; roundingAdjustment }
// payments.ts
interface TenderInput { cash: boolean; amount: number }        // cash: amount = entregado
interface SettledPayment { cash; amount; tendered?; change? }
type SettleError = 'INSUFFICIENT' | 'NON_CASH_OVERPAY' | 'MULTIPLE_CASH' | 'EMPTY'
settlePayments(total, tenders): Result<{ payments: SettledPayment[]; change: number }, SettleError>  // Σ amount === total
// cost.ts
weightedAverageCost({ stockQtyMilli, avgCost, inQtyMilli, inUnitCost }): number
// returns.ts
returnableQty(soldQtyMilli, returnedQtyMilli): number
prorateReturnLine({ soldQtyMilli, returnedBeforeMilli, qtyMilli, net, gross }): Result<{ net; tax; gross }, 'EXCEEDS_RETURNABLE'>
// version.ts
CORE_VERSION: string    // = package.json version (test)
```

**packages/contracts/src**: `primitives.ts`, `pagination.ts`, `settings.ts`, `catalog.ts`, `customer.ts`, `user.ts`, `payment.ts`, `sale.ts`, `return.ts`, `credit.ts`, `inventory.ts`, `stock-take.ts`, `shift.ts`, `sync.ts`, `index.ts`; un `*.test.ts` por archivo. Cada archivo exporta `XSchema` + `type X = z.infer<…>`.
- **primitives**: `IdSchema = z.uuid()`, `ClientIdSchema` = uuid v7 (verificar API zod 4.6: `z.uuid({version:'v7'})` o `z.uuidv7()`), `MinorSchema = z.int().nonnegative()`, `SignedMinorSchema = z.int()`, `QtyMilliSchema = z.int().positive()`, `SignedQtyMilliSchema` (≠0), `RateBpSchema`/`BpSchema` 0..10000, `EpochMsSchema`, `CurrencySchema` `/^[A-Z]{3}$/`, `CountrySchema` `/^[A-Z]{2}$/`, `LocaleSchema` (2..35), `TimezoneSchema`, `ReasonTextSchema` trim 1..200, `ReferenceSchema` (D10), `SyncMetaSchema { updatedAt, deletedAt nullable }`.
- **pagination**: `CursorQuerySchema { cursor ≤512 opt, limit coerce int 1..500 default 500 }`, `pageSchema(item)` → `{ items, nextCursor: string|null }`, `type Page<T>`.
- **settings**: `StoreSettingsSchema { country, currency, locale, timezone, pricesIncludeTax, taxLabel, defaultTaxRateId, cashRoundingMinor, cashRoundingMode (D2), allowNegativeStock, variantsEnabled, discountLimitCashierBp (D3), returnWindowDays 0..365, adjustmentApprovalThreshold, cashDifferenceThreshold, receiptFooter ≤500, receiptWidth 58|80 }`; `StoreSchema = { id, name } + settings + SyncMeta`.
- **catalog**: `UnitSchema {id, code /^[A-Z]{1,6}$/, name, allowsFraction}`, `CategorySchema`, `TaxRateSchema {id, name, rateBp, exempt}` (exempt ⇒ rateBp 0), `ProductSchema {id, name, categoryId?, unitId, isWeighed, taxRateId, barcode? 1..48, sku?, price, cost, minStock (milli), trackStock, active, ...SyncMeta}`, `ProductVariantSchema {id, productId, attributes record(≤30 → ≤60, máx. 5 claves), barcode, sku, price nullable (hereda), cost, minStock, isDefault, active, ...SyncMeta}` (D12).
- **customer**: `{id, name, documentType?, documentNumber?, phone?, creditLimit (def. 0), active, ...SyncMeta}`.
- **user**: `RoleSchema = ['OWNER','ADMIN','MANAGER','CASHIER']`, `UserSummarySchema`. Sin hash de PIN (Fase 2).
- **payment**: `PaymentKindSchema` (9 de POLICIES), `PaymentMethodSchema {id, kind, label, enabled, requiresReference, sortOrder, ...SyncMeta}`, `PaymentSchema {id, methodId, kind, amount >0, tendered?, change?, reference?}`; tendered/change solo CASH y `tendered - change === amount`.
- **sale**: `SaleStatusSchema ['COMPLETED','VOIDED']`, `SaleFlagSchema ['TOTAL_MISMATCH', …D8]`, `TicketNumberSchema /^[A-Z0-9]{1,8}-\d{6,}$/`; `SaleItemSchema {id, productId, variantId, name, unitPrice, unitCost, qtyMilli, lineDiscount, lineDiscountReason?, globalDiscountShare, taxRateBp, net, tax, gross}` (lineDiscount>0 ⇒ motivo); `SaleSchema {id: ClientId, number, registerId, shiftId, userId, customerId?, status 'COMPLETED', currency, pricesIncludeTax, cashRoundingMinor, cashRoundingMode, coreVersion, globalDiscount, globalDiscountReason?, subtotal, taxTotal, discountTotal, roundingAdjustment (signed), total, createdAt, items 1..500, payments 1..10, approvals [{action ['DISCOUNT_OVER_LIMIT','PRICE_OVERRIDE','CREDIT_OVER_LIMIT'], managerId, at}] default []}`; refine solo de forma: STORE_CREDIT ⇒ customerId. `SaleReviewSchema {saleId, number, flags, clientTotal, serverTotal, coreVersion, createdAt}`.
- **return**: `ReturnReasonSchema` (5 de POLICIES), `ReturnDestinationSchema ['RESTOCK','SHRINK']`, `ReturnItemSchema {id, saleItemId, productId, variantId, qtyMilli, destination, net, tax, gross}`, `ReturnSchema {id: ClientId, number, saleId? (sin ticket: gerente), shiftId, userId, reason, note?, items ≥1, refunds (Payment sin tendered/change), refundTotal, roundingAdjustment, approvedBy?, createdAt}`.
- **credit**: `CreditEntryTypeSchema ['CHARGE','PAYMENT','ADJUSTMENT']`, `CreditEntrySchema {id, customerId, type, amount signed (delta), refId?, methodId?, at}`; CHARGE>0, PAYMENT<0, ADJUSTMENT≠0.
- **inventory**: `StockMovementTypeSchema` (13 de POLICIES §6), `StockMovementSchema {id, variantId, productId, type, qtyMilli signed, unitCost?, refId?, at}`, `AdjustmentTypeSchema` (ADJ_* sin ADJ_COUNT), `StockAdjustmentSchema {…, note: ReasonText, userId, approvedBy?, at}`, `SupplierSchema`, `PurchaseItemSchema`, `PurchaseSchema {id, supplierId?, documentRef? ≤60, items ≥1, receivedBy, receivedAt}`.
- **stock-take**: scope `['ALL','CATEGORY']` (CATEGORY ⇒ categoryId), líneas `{variantId, productId, systemQtyMilli int, countedQtyMilli ≥0}`, `StockTakeSchema {id, scope, categoryId?, startedAt, completedAt, startedBy, approvedBy, lines ≥1}`.
- **shift**: `ShiftOpenedSchema`, `ShiftClosedSchema {…, difference signed, note?, approvedBy?}` (difference≠0 ⇒ nota), `CashMovementSchema {id, shiftId, direction IN|OUT, reason [SUPPLIER_PAYMENT, EXPENSE, WITHDRAWAL, DEPOSIT, OTHER], amount >0, note?, userId, approvedBy?, at}`.
- **sync**: `SyncEventTypeSchema` (13 de DOMAIN); envelope `{ id: ClientId, type, occurredAt, deviceId, userId, schemaVersion: 1, payload }` con `discriminatedUnion('type')` (SALE_CREATED→Sale; SALE_VOIDED→{saleId, reason, voidedBy, approvedBy?, voidedAt}; RETURN_CREATED; SHIFT_OPENED/CLOSED; CASH_MOVEMENT_RECORDED; STOCK_ADJUSTED; STOCK_TAKE_COMPLETED; PURCHASE_RECEIVED; CUSTOMER_PAYMENT_RECORDED→{id, customerId, amount, methodId, kind, reference?, shiftId?, at}; PRODUCT_UPSERTED→{product, variants}; CUSTOMER_UPSERTED; SETTINGS_UPDATED). Sin tenantId/storeId (salen del token). `PushRequestSchema {events 1..20}`, `PushResultSchema {eventId, status ok|duplicate|error, code?, message?}`, `PushResponseSchema {results, serverTime}`, `PullCollectionSchema` (9 de DOMAIN), `PullQuerySchema`, `pullResponseSchema(item)` = page + `serverTime`, `PULL_ITEM_SCHEMAS`.

### 2. Reglas numéricas
1. Entradas/salidas `number` entero seguro (`assertSafeInt`); intermedios > 2^53 con `BigInt` en `mulDivRound/Floor`. Prohibido `parseFloat`/`toFixed`.
2. Redondeo half-up alejado de cero, entero (D1). Paridad con `Math.round` del seed (`tools/seed/generate.mjs`, `calcLine`).
3. Por línea: `listAmount = round(unitPrice*qty/1000)`; `base = listAmount - lineDiscount - globalShare` (RangeError si <0). Incluido: `net = round(base*10000/(10000+bp))`, `tax = base-net`, `gross = base`. No incluido: `net = base`, `tax = round(base*bp/10000)`, `gross = base+tax`. Totales = Σ líneas (diferencia de céntimos vs impuesto sobre total: aceptada; `taxBreakdown` por tasa).
4. Tasa en bps (1800 = 18 %).
5. Descuento % en bps; global % sobre Σ(listAmount − lineDiscount).
6. Prorrateo global: mayor residuo, pesos `listAmount - lineDiscount`, empate índice menor, antes del impuesto.
7. Redondeo en efectivo solo si todos los pagos son cash; NEAREST = half-up al múltiplo, DOWN = floor; incremento 0 → adj 0; `total = Σgross + adj`.
8. Pagos: Σ amount === total; ≤1 línea cash (D9); no-cash ≤ total; cash amount = total − Σnoncash; change = tendered − amount.
9. Costo promedio: `round((stock*avg + inQty*inCost)/(stock+inQty))`; stock ≤ 0 → inCost (D6).
10. Devolución parcial acumulada: `gross_k = round(G*(prev+q)/S) - round(G*prev/S)` (igual net); `tax = gross - net`.
11. 1 unidad = 1000 milésimas.
12. Formato con `Intl` cacheado; parseo vía `formatToParts`, sin float.

### 3. Casos de test (valores esperados) — ver informe del architect; resumen
- int: `mulDivRound(25,1800,10000)=5`, `(1290,250,1000)=323`, `(1499,1,2)=750`, `(-5,1,2)=-3`, BigInt `(1e12,1e12-1,1e12)=999999999999`; RangeError con 1.5/NaN/2**53/negativo con min 0/d=0.
- money: digits PEN 2, USD 2, CLP 0, JPY 0, KWD 3, `'XXXX'` RangeError; `formatMoney(123456,'PEN','es-PE')="S/ 1,234.56"`, `(3980,'CLP','es-CL')="$3.980"`, `(1234567,'KWD','en-US')="KWD 1,234.567"`, `(123456,'EUR','de-DE')="1.234,56 €"`, `(0,PEN)="S/ 0.00"`, `(-350,PEN)` contiene `-` y `3.50`; caché (1 construcción para 2 llamadas); `parseMoney`: '12.50' PEN es-PE→1250, '12,5' EUR es-ES→1250, '1.234,56' EUR de-DE→123456, '3.980' CLP es-CL→3980, '1,234.567' KWD en-US→1234567, '0'→0; null: '', 'abc', '-5', '12.345' PEN, '1e3'. `percentOfBp(1999,500)=100`, `(1000,0)=0`. Normalizar ` `/` `.
- quantity: lineAmount (1290,250)=323, (333,1500)=500, (1000,333)=333, (1000,1000)=1000, (0,5000)=0; parseQtyMilli '0,250' es-ES→250, '0.25' es-PE→250, '1'→1000, '1.2345'→null, '-1'→null; formatQty (250,'es-PE')="0.25", con min 3 "0.250", (1500,'es-ES')="1,5".
- allocation: (100,[1,1,1])→[34,33,33]; (100,[500,300,200])→[50,30,20]; (10,[3333,3333,3334])→[3,3,4]; (5,[0,10,10])→[0,3,2]; (0,[5,5])→[0,0]; (1e12,[1e12-1,1])→[999999999999,1]; RangeError (11,[5,5]), (1,[0,0]), (1,[-1,2]). Property: mulberry32 semilla 42, 1000 casos (Σ=total, 0≤parte≤peso, |parte−total·w/W|<1).
- discount: exceedsDiscountLimit {1000,50,500}→false, {1000,51,500}→true, {0,0,500}→false, {999,50,500}→true.
- tax: incluido (1000,1000,0,1800)→847/153/1000; no incluido →1000/180/1180; (25,1000,0,1800) no incl. → tax 5, gross 30; (5,1000,0,10000) incl. → net 3, tax 2; pesable incl. (1290,250,0,1800)→list 323, net 274, tax 49, gross 323; no incl. →323/58/381; CLP incl. 19 % (1990,2000,0,1900)→base 3980, net 3345, tax 635; tasa 0 (550,3000,0,0)→1650/0/1650 ambos modos; desc. línea incl. (1000,2000,200,1800)→base 1800, net 1525, tax 275; errores (lineDiscount>list, qty negativa, precio no entero, rateBp fuera de rango); sumLines con 2 tasas. Parity: 2000 casos vs fórmula del seed.
- sale: A 1000×1000, B 500×2000, C 250×1000, global 100 → incl. 18 %: shares [45,44,11], bases [955,956,239], net [809,810,203], tax [146,146,36], subtotal 1822, tax 328, gross 2150, listTotal 2250, discountTotal 100; no incl.: tax [172,172,43], gross [1127,1128,282], subtotal 2150, tax 387, total 2537; C exento incl.: C net 239 tax 0, tax total 292, subtotal 1858, breakdown 2 tasas; global 225 → [100,100,25]; A lineDiscount 100 + global 215 → [90,100,25]; error global 2251.
- cash-rounding: NEAREST (1537,10)→1540 +3, (1534,10)→1530 −4, (1535,10)→1540 +5, (1537,5)→1535 −2, (1538,5)→1540 +2; DOWN (1537,10)→1530 −7; (1530,10)→0; incr. 0→0; CLP (3985,10,NEAREST)→3990; cashRoundingApplies [cash] true, mixto false, [] false; finalizeTotal allCash=false → 0.
- payments: total 2150 [cash 5000]→change 2850; [YAPE 1000, cash 2000]→cash 1150, change 850; [YAPE 1000, PLIN 1150]→0; [CARD 3000]→NON_CASH_OVERPAY; [YAPE 1000, cash 1000]→INSUFFICIENT missing 150; [cash,cash]→MULTIPLE_CASH; []→EMPTY; [STORE_CREDIT 2150]→ok.
- cost: (10000,500,5000,800)→600; (10000,500,20000,650)→600; (3000,100,1000,101)→100; (3000,100,1000,102)→101; pesable (2500,1200,750,1500)→1269; stock 0→800; stock −2000→800; BigInt (1e9,1e7,1e9,1e7)→1e7; inQty 0 lanza.
- returns: returnableQty(3000,2000)=1000; S 3000, G 3000, N 2542, tres de 1000 → (847,153,1000),(848,152,1000),(847,153,1000); S 1000, G 955, N 809: 400→(324,58,382), luego 600→(485,88,573); pesable S 250, G 323: 125→162, luego 125→161; (S 3000, prev 2000, q 1500)→EXCEEDS_RETURNABLE.
- version: `CORE_VERSION === package.json version` (reemplaza `index.test.ts`).
- contracts: fixture válido por schema + inválidos (uuid no v7, amount 1.5, qtyMilli 0, receiptWidth 70, rateBp 10001, exempt con rateBp>0, tendered en YAPE, STORE_CREDIT sin customerId, descuento sin motivo, 21 eventos, type desconocido, CHARGE negativo, CATEGORY sin categoryId, diferencia de caja sin nota). **Venta con total que no cuadra PASA `SaleSchema.parse`.** `pullResponseSchema(ProductSchema)` acepta `nextCursor: null` + `serverTime`; `CursorQuerySchema` rechaza limit '600' y default 500; `expectTypeOf` de `CashRoundingMode`.

### 4. Cobertura
- Dev dep raíz `@vitest/coverage-v8` en la **misma versión que vitest** (verificar con `pnpm view`).
- `packages/core/vitest.config.ts`: provider v8, include `src/**/*.ts`, exclude tests e `index.ts`, reporters text + json-summary, umbrales 95 en lines/statements/functions/branches.
- `packages/core` script `test`: `vitest run --coverage`. contracts sin umbral.
- Si `pnpm arch` marca `vitest.config.ts`/tests en `core-sin-dependencias`: añadir `pathNot: '(\\.(test|spec)\\.ts|vitest\\.config\\.ts)$'` (aprobado por arquitectura; lo hace backend-engineer).

### 5. Dueños
- test-engineer: todos los `packages/{core,contracts}/src/*.test.ts`; borra los `index.test.ts` actuales.
- backend-engineer: todos los `.ts` no-test, `packages/core/vitest.config.ts`, scripts de ambos `package.json`, dev dep raíz + lockfile, ajuste de `.dependency-cruiser.cjs` si hace falta. No toca tests.
- Revisores: solid, data-integrity-guardian, security (ReferenceSchema/PAN, sin pinHash), performance (caché Intl; `calcSale` 100 líneas < 1 ms; ruta BigInt), architect (revisión). Sin ux-reviewer.

### Warnings
- Strings de `Intl` dependen del ICU de Node 26; en Hermes (Fase 3) verificar `formatToParts` y `resolvedOptions`.
- `CORE_VERSION` viaja en el snapshot de la venta; `/release` debe mantenerla igual a `package.json`.
- No se tocan tablas ni migraciones.

## Decisiones del usuario (2026-11-29) — todas según recomendación del architect
- **D1** Redondeo general **half-up alejado de cero** (paridad con `Math.round` del seed).
- **D2** Nuevo ajuste `cashRoundingMode: 'NEAREST' | 'DOWN'`, **DOWN por defecto** (PE). Solo aplica si todos los pagos son efectivo.
- **D3** `discountLimitCashierPct` → **`discountLimitCashierBp`** (def. 500 = 5 %).
- **D4** Costo en **unidades menores** (MVP).
- **D5** Costo **neto, sin impuesto**; margen = Σnet − unitCost·qty.
- **D6** Costo promedio con stock ≤ 0 → **se reinicia al costo de entrada**.
- **D7** Devoluciones parciales con **método acumulado**; solo la devolución **total** reembolsa `sale.total` incluido el redondeo en efectivo (`Return.roundingAdjustment`); las parciales no redondean.
- **D8** Σpagos ≠ total en servidor → aceptar y marcar flag nuevo **`PAYMENT_MISMATCH`** (misma lista de revisión del gerente).
- **D9** **Una sola línea CASH** por venta.
- **D10** `ReferenceSchema`: `max(64)` y **rechaza secuencias de 13–19 dígitos que pasan Luhn** (posible PAN).
- **D11** Fechas en el cable en **epoch ms** (`timestamptz` solo dentro de PostgreSQL).
- **D12** Todo producto tiene ≥1 `ProductVariant` con `isDefault = true` y **id propio**; ventas, stock, compras, conteos y devoluciones referencian siempre `variantId` (+ `productId` denormalizado).
- Menores aceptados: motivo de descuento texto libre 1..200; ticket `^[A-Z0-9]{1,8}-\d{6,}$`; un solo impuesto ad-valorem por producto; hash de PIN fuera de contracts hasta Fase 2.

## Plan de corrección — vuelta 1 (architect, 2026-11-30)
Usuario: **Q1 = A** (venta con total 0 sin pagos) y **Q2 = (a)** (signo estricto por tipo).

1. **D7 nueva fórmula** (`core/returns.ts`; la firma no cambia). Con `T = gross − net`: `Gc(x) = mulDivRound(G, x, S)`; `Tc(x) = G === 0 ? 0 : mulDivRound(T, Gc(x), G)`; `gross_k = Gc(prev+q) − Gc(prev)`; `tax_k = Tc(prev+q) − Tc(prev)`; `net_k = gross_k − tax_k`. Garantiza `0 ≤ tax_k ≤ gross_k` y sumas exactas. `net > gross` → RangeError. Los tests actuales de returns **no cambian de valor**. Nuevos: G=4, N=3, S=5, prev=2, q=1 → {0,0,0}; q=1000 ×5 sobre S=5000 (G=4, N=3) → gross [1,1,0,1,1], tax [0,1,0,0,0], net [1,0,0,1,1]; G=0 → 0; `returns.property.test.ts` (mulberry32 semilla 42, 2000 líneas, `0 ≤ tax ≤ gross` y sumas exactas). `returnableQty(1000, 2000)` → RangeError.
2. **Devolución sin ticket** (`contracts/return.ts`): `ReturnItem.saleItemId` opcional y nuevos `unitCost?` y `taxRateBp?`. Con `saleId`: todos los ítems con `saleItemId` y ninguno con `unitCost`/`taxRateBp`. Sin `saleId`: ningún `saleItemId`, todos con `unitCost` y `taxRateBp`; se exige `approvedBy`, `roundingAdjustment === 0` y ningún reembolso STORE_CREDIT.
3. **Pagos en el cable**: `PaymentSchema` solo valida forma (`tendered` y `change` juntos y solo en CASH); se quita la aritmética. En core, nueva `settlementIssues(total, payments): SettlementIssue[]` con `'SUM_MISMATCH' | 'NON_CASH_OVERPAY' | 'MULTIPLE_CASH' | 'CHANGE_MISMATCH'` (orden fijo; si no está vacía, el servidor marca PAYMENT_MISMATCH). Esperados con total 2150: cash 2150/5000/2850 → []; no-cash 1000 + cash 1150/2000/850 → []; cash 2150/5000/2800 → [CHANGE_MISMATCH]; no-cash 2000 → [SUM_MISMATCH]; no-cash 3000 → [SUM_MISMATCH, NON_CASH_OVERPAY]; 2 cash de 1075 → [MULTIPLE_CASH]. Nuevo error `SettleError` `'CASH_NOT_NEEDED'` cuando el no-efectivo es exactamente el total y hay línea cash: `[CARD 2150, cash 500]` → CASH_NOT_NEEDED. `NON_CASH_OVERPAY` queda solo para no-efectivo > total.
4. **Q1, total 0**: `payments` `.min(0).max(10)` con refine "vacío ⇔ total = 0". `settlePayments(0, [])` → ok `{payments: [], change: 0}`; `(0, [algo])` → `'NOTHING_DUE'`; `(>0, [])` → `EMPTY`; `settlementIssues(0, [])` → [].
4b. **Redondeo en efectivo**: un total positivo no baja a 0. DOWN (7,10) → {7,0}; NEAREST (4,10) → {4,0}; NEAREST (5,10) → {10,+5}; DOWN (10,10) → {10,0}; total 0 → {0,0}.
5. **`lineNo`** en `SaleItem` (`z.int().min(1).max(500)`), único dentro de la venta (refine). El servidor ordena por `lineNo`.
6. **Pasan a `ClientIdSchema` (v7)**: ShiftOpened.id, CashMovement.id, StockAdjustment.id, Purchase.id, StockTake.id, CustomerPaymentRecorded.id, CreditEntry.id, SaleItem.id, ReturnItem.id y PaymentBase.id. Las referencias, StockMovement, el catálogo y las demás entidades LWW siguen con `IdSchema`.
7. **Refines**: ProductUpserted con exactamente un `isDefault`, `variants[].productId === product.id` e ids de variante únicos. CustomerPaymentRecorded con `kind !== 'STORE_CREDIT'`. **Q2(a)**: ADJ_DAMAGE, ADJ_EXPIRED, ADJ_LOSS y ADJ_INTERNAL_USE < 0; ADJ_ERROR, ADJ_OTHER y ADJ_COUNT ≠ 0; OPENING, PURCHASE, SALE_VOID y RETURN_CUSTOMER > 0; SALE y RETURN_SUPPLIER < 0. Va en StockAdjustmentSchema y StockMovementSchema.
8. **Seguridad**:
   - **B1 `looksLikePan`** (privado): NFKC; quitar `\p{Cf}`; rechazar `\p{Nd}` no ASCII; agrupar dígitos ASCII separados por tramos de hasta 3 caracteres que no sean letra ni número (las letras cortan el grupo); en grupos de 13 o más dígitos, Luhn en prefijos y sufijos de 13..min(19, len).
     - Se rechazan: `4111111111111111`, con espacios, `.`, `_` o ` / `; `x4111111111111111`; `41111111111111110`; `04111111111111111`; ZWSP intercalado; ancho completo; dígitos arábigos.
     - Se aceptan: `OP-12345678`, `Yape 123456` y un número de 16 dígitos que no pase Luhn en prefijos ni sufijos (test-engineer lo confirma).
     - También se aplica en `ReasonTextSchema`.
   - **Helper `plainText(min, max, {multiline?})`**: trim y rechaza `\p{Cc}` (solo `receiptFooter` permite `\n`). Se usa en nombres, `label`, `taxLabel`, ReasonText, `receiptFooter`, `documentRef`, `phone` y `document*`.
   - **B2**: `approvals.max(10)`; `TicketNumber.max(32)`; `SaleReview.flags` con `.max(options.length)` y valores únicos.
9. **SyncMeta** en Unit y TaxRate (en TaxRate, `extend` antes del refine). Test: cada esquema de `PULL_ITEM_SCHEMAS` conserva `updatedAt` y `deletedAt`.
10. **Mejoras baratas que entran**:
    - `pullResponseSchema = pageSchema().extend({serverTime})` y `PullResponse<T> = Page<T> & {serverTime}`, con `expectTypeOf`.
    - `parseScaled('12.')` y `'1.'` → null.
    - `BP_SCALE = 10000` exportado.
    - `discountFromBp` delega en `percentOfBp`.
    - `sumLines` en una sola pasada.
    - `calcSale` valida `lineDiscount ≤ listAmount` antes de prorratear ("línea i: el descuento excede…").
    - `looksLikePan` deja de exportarse.
    - `toDecimalString` pasa a `decimal.ts`.
    - `assertSafeInt` acepta `opts.max`, y se usa para `rateBp`.
    - **Se difieren**: strictObject (no se adopta, decisión final); Locale/Timezone con Intl (Fase 3); claves de `attributes` (Fase 4); límites de body y push (Fases 2 y 6); SUPPLIER_UPSERTED (Fase 8); precio de la devolución sin ticket (Fase 9).
- **Aclaraciones del orquestador** (señaladas por docs-keeper):
  - El punto 4 en contracts queda **solo forma**: `payments` 0..10, sin refine contra el total (sería aritmética y contradice D8). La regla vive en core: total > 0 con [] → `settlementIssues` da [SUM_MISMATCH]; `[CARD 2150, cash 500]` con total 2150 → [SUM_MISMATCH].
  - El PAN en `reference` se sigue rechazando en el cable (D10, decisión del usuario). La app debe bloquear la captura antes de guardar.
  - Category también lleva SyncMeta: lo cubre el test genérico de `PULL_ITEM_SCHEMAS`.
- docs-keeper (vuelta 1): POLICIES §2/§3/§5/§6, DOMAIN y la adenda del ADR 0006 actualizados.
- test-engineer (vuelta 1): tests en rojo (31 en core y 77 en contracts). Fixture corregido: `4111111111111112` sí se rechaza porque su prefijo de 13 dígitos pasa Luhn; el aceptado pasa a ser `2026113012345678`.
- backend-engineer (vuelta 1): implementado. typecheck 4/4, lint OK, arch OK, tests: contracts 335/335, core 186/186, backend 4/4. Cobertura de core 100 % en todas las métricas.
- git-flow-manager (vuelta 1): 7 commits `1bdac24`..`6f28d4d`, sin push.
- security-reviewer (seguimiento) APPROVE: B1 y B2 cerrados y sin riesgo de ReDoS. Warnings:
  - **Falsos positivos de PAN**: una referencia numérica legítima de 13 dígitos se rechaza ~10 % de las veces, una de 16 ~57 % y una de 19 o más ~75 %. Afecta a transferencias bancarias y CCI, no a Yape/Plin. Opción: probar Luhn solo en ventanas que empiecen por 2–6 (IIN). **Decidir con el usuario antes de la Fase 5.**
  - Evasiones intencionales que quedan (PAN en medio del grupo, separadores de 4 o más caracteres, letras o rellenos de categoría letra): documentar como límite conocido de D10.
  - `barcode`, `sku`, `attributes` y `coreVersion` sin filtro de caracteres de control.
  - `plainText` admite `\p{Cf}` (override bidi).
  - Fase 3: además de lo ya anotado, verificar en Hermes el lookahead y `matchAll`; si `normalize` no está, el filtro debe fallar cerrado.
- data-integrity-guardian (seguimiento) CHANGES_REQUESTED: B1–B4 cerrados. Fuerza bruta: 0 casos con impuesto negativo (antes 4 799). Probe de 50 000 líneas con sumas exactas, incluida la ruta BigInt. **Blocker nuevo**: `return.ts:57` exige `refunds.min(1)` con importes > 0, pero una devolución puede reembolsar 0 legítimamente (línea {0,0,0} por D7, o devolver una venta de total 0 por Q1). Hoy no se registra y el stock no vuelve. Warnings: `assertSafeInt` en `settlementIssues`; `RETURN_MISMATCH` o lista de revisión en las Fases 6/9.

## Vuelta 2 (orquestador)
- contracts: `Return.refunds` `.max(10)` solo de forma, sin `min(1)`. El servidor compara Σ refunds con `refundTotal` y marca la diferencia, sin rechazar (igual que D8).
- core: `settlementIssues` valida sus entradas con `assertSafeInt`.
- Security, warning 3, por ser barato:
  - `BarcodeSchema` y `SkuSchema`: ASCII imprimible `/^[\x21-\x7E]+$/`, con los mismos largos de hoy.
  - Claves y valores de `attributes`: `plainText(1, 30)` y `plainText(1, 60)`.
  - `coreVersion`: regex semver `^\d{1,4}\.\d{1,4}\.\d{1,6}(-[0-9A-Za-z.-]{1,32})?$`.
- Se difieren: `\p{Cf}` en plainText (afecta a árabe y hebreo); los falsos positivos de PAN, que el usuario decide antes de la Fase 5.
- Fase 3: verificar en Hermes `normalize('NFKC')` y `\p{…}` con la bandera `/u`.

## Log
- Rama `feature/core-contracts` creada por git-flow-manager desde `develop` (sin cambios remotos).
- architect (diseño): APPROVE; D1–D12 respondidas por el usuario (todas según recomendación).
- test-engineer: tests rojos en `packages/{core,contracts}/src/*.test.ts` (14 archivos por paquete; fallan por módulos inexistentes). Borrados los `index.test.ts`. Supuestos de nombres que **mandan sobre el plan** (los fija el test): ShiftOpened `{id, registerId, userId, openingAmount, openedAt}`; ShiftClosed `{shiftId, closedBy, closedAt, expectedCash, countedCash, difference, note?, approvedBy?}`; envelope `SyncEventSchema`; `discountTotal = lineDiscountTotal + globalDiscount`; INSUFFICIENT con `detail.missing`; no enteros → RangeError; `UserSummary` descarta `pinHash`. contracts necesita devDependency `@smartpos/core` (workspace) para el `expectTypeOf`.
- backend-engineer: core + contracts implementados; lint y arch OK; contracts 212/212, backend 4/4, core 142/143; cobertura core (sin allocation.test) 99.6 % stmts / 98.9 % branches / 100 % funcs / 99.5 % lines. `@vitest/coverage-v8 ^5.1.2` en la raíz; contracts con devDep `@smartpos/core`; `health.ts` conservado. Implementación: `calcLine` acepta `extraDiscount?` (parte del global); `settlePayments` → `NON_CASH_OVERPAY` si el no-efectivo ya cubre el total y hay línea cash; `ReferenceSchema` quita espacios y guiones antes del Luhn; `PaymentBaseSchema` + `RefundSchema` (omit); `StockTake.lines` ≤ 50 000; `CORE_VERSION` literal (lo vigila `version.test.ts`). En Windows, `pnpm install` falla de forma intermitente ("concurrent package import"); se recupera con `--frozen-lockfile`.
- Error del plan: `allocateProportional(100,[1,1,1])` contradecía la regla total > W → RangeError. Se cambia el test a `(100,[100,100,100]) → [34,33,33]`, más el tipado del property test (TS 6). Vuelve a test-engineer.
- git-flow-manager: 14 commits atómicos (`70c041c`..`1b9deb9`), sin push.
- Revisión vuelta 1:
  - solid-reviewer APPROVE con warnings: `percentOfBp`≡`discountFromBp`; `BP_SCALE`; `toDecimalString` → `decimal.ts`; `sumLines` en una pasada; validar `lineDiscount ≤ listAmount` antes de prorratear; `NON_CASH_OVERPAY` con exceso 0 confunde; `assertSafeInt` con `max`; helpers DRY de strings en contracts; `looksLikePan` no público; `Page<T>`/`PullResponse<T>` derivados o con test de tipos; fixtures de test compartidos.
  - security-reviewer CHANGES_REQUESTED: **B1** `ReferenceSchema` evadible (PAN + dígitos extra, otros separadores, caracteres `\p{Cf}`, dígitos no ASCII) → NFKC, quitar `\p{Cf}`, rechazar `\p{Nd}` no ASCII, agrupar dígitos con separadores no-letra y probar Luhn en prefijos y sufijos de 13–19; **B2** `approvals` sin `.max(10)`, `TicketNumberSchema` sin `.max(32)`, `SaleReview.flags` sin max. Warnings: tamaño total del push (20 × 50 000 líneas), claves de `attributes` (formato, contar antes), `Locale`/`Timezone` validados con Intl, control chars ESC/POS (Fase 10), PAN en notas, `strictObject` en escrituras/sync, `limit` estricto. Pendientes de Fase 2: tenant por token en cada referencia, roles en la ingesta, aprobaciones offline auditadas, hash de PIN en endpoint aparte, privacidad de doc/teléfono, límites de body y throttling.
  - architect (revisión) APPROVE. **Confirma** los nombres fijados por test-engineer (ShiftOpened `{id, …, openingAmount}`, ShiftClosed, PurchaseItem, StockAdjustment, `SyncEventSchema`, `PaymentBaseSchema`/`RefundSchema`, `health.ts`, `extraDiscount?`, `NON_CASH_OVERPAY`, StockTake ≤ 50 000, `CORE_VERSION` literal). Warnings: ids creados offline (ShiftOpened, CashMovement, StockAdjustment, Purchase, StockTake, CustomerPaymentRecorded) deberían ser `ClientIdSchema` v7 (regla 2 de CLAUDE.md); confirmar `pnpm arch` con tests de core; tamaño del conteo en push (Fase 6); `pullResponseSchema` vía `pageSchema().extend`; documentar que se use `PaymentSchema` y no la base; `returnableQty` negativo; `parseScaled('12.')` acepta; `looksLikePan` con tramos > 19 dígitos.
  - data-integrity-guardian CHANGES_REQUESTED (sin float, Σ exactas en 5 000 ventas y 20 000 devoluciones, paridad con el seed y snapshot OK): **B1** `UnitSchema`/`TaxRateSchema` sin `SyncMeta` (los borrados no llegan al cliente); **B2** la devolución acumulada puede dar `tax < 0` (G=4, N=3, S=5, prev=2, q=1 → {1,−1,0}; 4 799 casos) y Zod la rechaza → cambiar la fórmula D7 (impuesto acumulado acotado); **B3** devolución sin ticket: `saleItemId` obligatorio, `approvedBy` no exigido, falta `unitCost`; **B4** el refine `tendered − change === amount` rechaza la venta entera (contradice "nunca se rechaza") → mover a input/core y marcar `PAYMENT_MISMATCH` en el servidor. Warnings: `ProductUpserted` con exactamente una variante default y el mismo productId; ids v7 internos; signo por tipo de ajuste; `STORE_CREDIT` en abono de fiado; venta con total 0; `lineNo` para desempate determinista; LWW de settings/producto (Fase 6); bypass de PAN (coincide con security B1); seed desalineado (Fase 2/4).
  - performance-reviewer APPROVE (Node 26, JIT): calcSale de 100 líneas p50 10–35 µs / p99 55–170 µs (objetivo < 1 ms); parte de core del cobro p99 150 µs; formatMoney en caché 0.68 µs (en frío 13 ms); SaleSchema.parse de 100 ítems p50 182 µs; PushRequest 20×100 (630 KB) p50 4.3 ms. **En modo solo intérprete (aprox. Hermes), calcSale de 100 con descuento global da p99 2.1 ms** → medir en dispositivo en la Fase 5; arreglo opcional: menos arreglos intermedios en `sale.ts`/`tax.ts`. Pendientes: Fase 3, precalentar Intl tras la primera pantalla, verificar `format(string)` en Hermes y medir el import de contracts en frío; Fase 5, atajo en Number en `exceedsDiscountLimit` y validar Zod solo al encolar; Fase 6, el body por defecto de Express (100 KB) rechaza lotes de push. Benchmarks en el scratchpad (no en el repo).
- docs-keeper: decisiones registradas en `docs/POLICIES.md`, `docs/DOMAIN.md` y ADR `docs/decisions/0006-reglas-numericas-y-contratos-fase-1.md`.
- data-integrity-guardian (seguimiento, tras la vuelta 2): APPROVE. Cierra B1–B4 y el blocker de reembolsos (`refunds` sin `min(1)`).
- qa-verifier: APPROVE con comandos reales sin caché, sobre 25 commits de `feature/core-contracts` sobre `develop` @1663f31. Typecheck 4/4; lint; arch; tests: core 187, contracts 364, backend 4, mobile 1; cobertura de core 100 %; `node scripts/git/selftest.mjs` OK.
- Cierre de Fase 1 en docs: `docs/PLAN.md` marca las tres casillas de la Fase 1. Aprobaciones de solid, architect, performance, security y data-integrity tras 2 vueltas.

## Pendientes para fases siguientes
- **Fase 2**: tenant por token en cada referencia; roles en la ingesta; aprobaciones offline auditadas; hash de PIN en un endpoint aparte; límite de body; seed alineado con los contratos.
- **Fase 3**: verificar en Hermes `Intl` `format(string)`, `normalize('NFKC')`, `\p{…}` con `/u`, lookahead y `matchAll` (si `normalize` no está, el filtro de PAN debe fallar cerrado); precalentar Intl tras la primera pantalla; medir el peso del import de contracts en frío; Locale/Timezone validados con Intl.
- **Fase 4**: claves de `attributes` (formato y conteo); seed con variantes.
- **Fase 5**: decisión del usuario sobre falsos positivos de PAN (prefiltro por IIN 2–6); `calcSale` medido en dispositivo con p99 < 1 ms (en intérprete, ~2.1 ms con descuento global); atajo en Number en `exceedsDiscountLimit`; validar Zod solo al encolar.
- **Fase 6**: límite de body y tamaño del push (el body por defecto de Express, 100 KB, rechaza lotes); LWW de settings y producto; flag de diferencia en reembolsos (`RETURN_MISMATCH`).
- **Fase 8**: `SUPPLIER_UPSERTED`.
- **Fase 9**: precio de la devolución sin ticket.
- **Fase 10**: sanear ESC/POS; `\p{Cf}` en `plainText` (hoy admitido por árabe y hebreo; decidir al imprimir).
