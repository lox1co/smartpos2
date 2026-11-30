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

## Log
- Rama `feature/core-contracts` creada por git-flow-manager desde `develop` (sin cambios remotos).
- architect (diseño): APPROVE; D1–D12 respondidas por el usuario (todas según recomendación).
- test-engineer: tests rojos en `packages/{core,contracts}/src/*.test.ts` (14 archivos por paquete; fallan por módulos inexistentes). Borrados los `index.test.ts`. Supuestos de nombres que **mandan sobre el plan** (los fija el test): ShiftOpened `{id, registerId, userId, openingAmount, openedAt}`; ShiftClosed `{shiftId, closedBy, closedAt, expectedCash, countedCash, difference, note?, approvedBy?}`; envelope `SyncEventSchema`; `discountTotal = lineDiscountTotal + globalDiscount`; INSUFFICIENT con `detail.missing`; no enteros → RangeError; `UserSummary` descarta `pinHash`. contracts necesita devDependency `@smartpos/core` (workspace) para el `expectTypeOf`.
- backend-engineer: core + contracts implementados; lint y arch OK; contracts 212/212, backend 4/4, core 142/143; cobertura core (sin allocation.test) 99.6 % stmts / 98.9 % branches / 100 % funcs / 99.5 % lines. `@vitest/coverage-v8 ^5.1.2` en la raíz; contracts con devDep `@smartpos/core`; `health.ts` conservado. Implementación: `calcLine` acepta `extraDiscount?` (parte del global); `settlePayments` → `NON_CASH_OVERPAY` si el no-efectivo ya cubre el total y hay línea cash; `ReferenceSchema` quita espacios y guiones antes del Luhn; `PaymentBaseSchema` + `RefundSchema` (omit); `StockTake.lines` ≤ 50 000; `CORE_VERSION` literal (lo vigila `version.test.ts`). En Windows, `pnpm install` falla de forma intermitente ("concurrent package import"); se recupera con `--frozen-lockfile`.
- Error del plan: `allocateProportional(100,[1,1,1])` contradecía la regla total > W → RangeError. Se cambia el test a `(100,[100,100,100]) → [34,33,33]`, más el tipado del property test (TS 6). Vuelve a test-engineer.
- docs-keeper: decisiones registradas en `docs/POLICIES.md`, `docs/DOMAIN.md` y ADR `docs/decisions/0006-reglas-numericas-y-contratos-fase-1.md`.
