# Dominio POS (modelo técnico)

Las reglas de negocio están en `docs/POLICIES.md`; aquí el modelo, contratos y sincronización.

## Convenciones
- Dinero: **enteros en unidades menores** (centavos). Cantidades: **enteros en milésimas** (`qtyMilli`; 1 unidad = 1000, 0.250 kg = 250).
- IDs: UUID v7 generados en el cliente. Fechas: **epoch ms en el cable** (contratos, API y sync; decisión D11); `timestamptz` solo dentro de PostgreSQL.
- Referencias de producto: venta, devolución, compra, movimiento de stock y línea de conteo referencian siempre `variantId` (+ `productId` denormalizado). Todo producto tiene ≥1 `ProductVariant` con `isDefault = true` y id propio (D12).
- Los esquemas SQLite y PostgreSQL NO se comparten; se comparten contratos Zod (`packages/contracts`) y lógica pura (`packages/core`).

## Configuración regional y de tienda
`country`, `currency` (ISO 4217), `locale`, `timezone`, `pricesIncludeTax`, `taxLabel`, `defaultTaxRateId`, `cashRoundingMinor` (0 = ninguno),
`cashRoundingMode` (`NEAREST` | `DOWN`; def. `DOWN` en PE, D2; solo aplica si todos los pagos son efectivo),
`allowNegativeStock`, `variantsEnabled`, `discountLimitCashierBp` (def. 500 = 5 %, D3; antes `discountLimitCashierPct`), `returnWindowDays`, `adjustmentApprovalThreshold`, `cashDifferenceThreshold`, `receiptFooter`, `receiptWidth` (58|80).
Decimales y símbolo de moneda salen de `Intl`.

## Impuestos y totales
Tasa en puntos básicos (`rateBp`: 1800 = 18 %); por producto (`taxRateId`, exento = 0).
Por línea: `listAmount = round(unitPrice * qtyMilli / 1000)`; `base = listAmount - lineDiscount - globalDiscountShare` (RangeError si < 0).
- Incluido: `net = round(base * 10000 / (10000 + rateBp))`, `tax = base - net`, `gross = base`.
- No incluido: `net = base`, `tax = round(base * rateBp / 10000)`, `gross = base + tax`.
- `round` = **half-up alejado de cero** a entero (D1). Intermedios que superen 2^53 se calculan con `BigInt` (`mulDivRound`/`mulDivFloor`). Prohibido `parseFloat` y `toFixed`.
- Prorrateo del descuento global (antes del impuesto): **mayor residuo** (Hamilton) con pesos `listAmount − lineDiscount`; empate → índice menor; Σ = total exacto.
- Tasa `rateBp` (1800 = 18 %); tasa 0 o exento: `net = gross`, `tax = 0`.
- Redondeo en efectivo: solo si todos los pagos son `CASH` (`NEAREST` | `DOWN`, incremento `cashRoundingMinor`; ver POLICIES §2).
`total = Σ gross + roundingAdjustment`. El servidor recalcula; si no cuadra **acepta** la venta con `flags: ['TOTAL_MISMATCH']`,
guarda `clientTotal` y `serverTotal` (y la versión de `core` del cliente, incluida en el snapshot) y genera alerta para el gerente. Responde `ok`.
Si Σ pagos ≠ total en el servidor: acepta y marca `flags: ['PAYMENT_MISMATCH']` (D8), misma lista de revisión.
Los contratos (`packages/contracts`) validan forma y rangos, **nunca** la aritmética de totales: una venta que no cuadra debe pasar Zod para que el servidor la marque.

## Costo y devoluciones (núcleo, Fase 1)
- **Costo**: promedio ponderado móvil en **unidades menores** (D4) y **neto, sin impuesto** (D5): `round((stock·avg + inQty·inCost) / (stock + inQty))`.
  Con stock ≤ 0 (D6) la entrada **reinicia** el promedio al costo de entrada. Margen = Σ net − `unitCost` · cantidad.
- **Devoluciones parciales** (D7): método acumulado sobre la venta original: `gross_k = round(G·(prev+q)/S) − round(G·prev/S)` (igual `net`); `tax = gross − net`.
  Solo la devolución total reembolsa `sale.total` con `Return.roundingAdjustment`; las parciales no redondean.
- **Pagos** (D9, D10): ≤1 línea `CASH` por venta; `tendered`/`change` solo en `CASH`; `reference` máx. 64 caracteres y sin secuencias de 13–19 dígitos que pasen Luhn (protección de PAN).

## Entidades
Tenant → Store → Register · User (OWNER/ADMIN/MANAGER/CASHIER; PIN: el hash no sale de `contracts` hasta la Fase 2) · Unit · Category · TaxRate · Product (barcode, sku, unit, isWeighed, cost, minStock) ·
ProductVariant (productId, id propio, `isDefault`, attributes `{talla, color…}`, barcode, sku, price?, cost, minStock; lo vendible y con stock; siempre ≥1 con `isDefault`, D12; si `variantsEnabled = false`, solo existe la default) ·
PaymentMethod (por tienda: kind, label, enabled, requiresReference, sortOrder) · Customer (document opcional, creditLimit) · CreditEntry (libro del fiado) ·
Supplier · Purchase/PurchaseItem · StockMovement (kardex, por `variantId`) · StockTake/StockTakeLine (conteo físico, por `variantId`) ·
Shift · CashMovement · Sale/SaleItem (`variantId`, unitCost snapshot en unidades menores y neto) · Payment (methodId, kind, amount, tendered, change, reference) ·
Return/ReturnItem (`variantId`) · AuditLog · SyncEvent (idempotencia) · Device.
Tipos de pago (`kind`): CASH, CARD_DEBIT, CARD_CREDIT, TRANSFER, YAPE, PLIN, WALLET, STORE_CREDIT, OTHER.
Estados de venta: `COMPLETED`, `VOIDED` (las "en espera" son solo locales y no existen en el servidor).
Flags de venta: `TOTAL_MISMATCH`, `PAYMENT_MISMATCH` (D8); ambos van a la lista de revisión del gerente.

## Sincronización (outbox + paginación)
**Push** — `POST /sync/push`: lote FIFO ≤ 20 eventos; respuesta por evento `ok | duplicate | error`; ante `error` se detiene el lote.
Eventos: `SALE_CREATED`, `SALE_VOIDED`, `RETURN_CREATED`, `SHIFT_OPENED`, `SHIFT_CLOSED`, `CASH_MOVEMENT_RECORDED`, `STOCK_ADJUSTED`,
`STOCK_TAKE_COMPLETED`, `PURCHASE_RECEIVED`, `CUSTOMER_PAYMENT_RECORDED`, `PRODUCT_UPSERTED`, `CUSTOMER_UPSERTED`, `SETTINGS_UPDATED`.
Cada manejador es idempotente por `event.id`, corre en transacción, recalcula totales y genera los movimientos (stock, crédito, caja).

**Pull paginado** — `GET /sync/pull?collection=<c>&cursor=<opaco>&limit=500`
→ `{ items, nextCursor | null, serverTime }`. El cursor codifica `(updatedAt, id)` (orden estable, sin saltos ni repetidos).
Colecciones: `store`, `taxRates`, `paymentMethods`, `units`, `categories`, `products`, `productVariants`, `customers`, `users`.
Borrados llegan como `deletedAt`. El cliente aplica **cada página en una transacción** y guarda el cursor por colección → la primera sincronización
(50 000 productos) es **reanudable**, muestra progreso y no bloquea la UI. Los endpoints de listado del API usan el mismo esquema `Page<T>` (cursor + limit).

**Cliente**: listas locales con paginación por clave (keyset); búsqueda con FTS5 (ver `docs/PERFORMANCE.md`).
**Conflictos**: catálogo/clientes/ajustes → último cambio gana (`updatedAt` del servidor). Operaciones (ventas, caja, ajustes) son append-only.
Reintentos con backoff; tras 5 fallos el evento pasa a `failed`, se muestra al gerente (reintento manual) y **la cola continúa** con el siguiente.
Los eventos que dependen de uno `failed` (p. ej. `SALE_VOIDED` de una venta fallida) fallarán a su vez y quedarán visibles; no se descartan.

**Sesión**: login solo online (`POST /auth/login`, luego pull). Offline, la sesión local sigue válida; el refresh se hace al reconectar.
**Alta**: `pnpm --filter backend tenant:create` crea tenant, tienda, cajas y primer OWNER (no hay endpoint público de registro).

## Temas e idiomas
Temas como datos (`themes.ts`): light, dark, forest, one-dark, gruvbox, nord, dracula, solarized-light + "sistema". Idiomas: es, en, pt (un archivo por idioma).

## Datos de prueba
`tools/seed/generate.mjs` genera datasets deterministas (bodega/retail) que respetan este modelo. Ver `tools/seed/README.md`.
