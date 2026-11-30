# Dominio POS (modelo técnico)

Las reglas de negocio están en `docs/POLICIES.md`; aquí el modelo, contratos y sincronización.

## Convenciones
- Dinero: **enteros en unidades menores** (centavos). Cantidades: **enteros en milésimas** (`qtyMilli`; 1 unidad = 1000, 0.250 kg = 250).
- IDs: UUID v7 generados en el cliente. Fechas: epoch ms (cliente) y `timestamptz` (servidor).
- Los esquemas SQLite y PostgreSQL NO se comparten; se comparten contratos Zod (`packages/contracts`) y lógica pura (`packages/core`).

## Configuración regional y de tienda
`country`, `currency` (ISO 4217), `locale`, `timezone`, `pricesIncludeTax`, `taxLabel`, `defaultTaxRateId`, `cashRoundingMinor` (0 = ninguno),
`allowNegativeStock`, `variantsEnabled`, `discountLimitCashierPct`, `returnWindowDays`, `adjustmentApprovalThreshold`, `cashDifferenceThreshold`, `receiptFooter`, `receiptWidth` (58|80).
Decimales y símbolo de moneda salen de `Intl`.

## Impuestos y totales
Tasa en puntos básicos (`rateBp`: 1800 = 18 %); por producto (`taxRateId`, exento = 0).
Por línea: `base = round(unitPrice * qtyMilli / 1000) - lineDiscount` (el descuento global se prorratea entre líneas antes).
- Incluido: `net = round(base * 10000 / (10000 + rateBp))`, `tax = base - net`, `gross = base`.
- No incluido: `net = base`, `tax = round(base * rateBp / 10000)`, `gross = base + tax`.
`total = Σ gross + roundingAdjustment`. El servidor recalcula; si no cuadra **acepta** la venta con `flags: ['TOTAL_MISMATCH']`,
guarda `clientTotal` y `serverTotal` (y la versión de `core` del cliente, incluida en el snapshot) y genera alerta para el gerente. Responde `ok`.

## Entidades
Tenant → Store → Register · User (OWNER/ADMIN/MANAGER/CASHIER, PIN) · Unit · Category · TaxRate · Product (barcode, sku, unit, isWeighed, cost, minStock) ·
ProductVariant (productId, attributes `{talla, color…}`, barcode, sku, price?, cost, minStock; lo vendible y con stock — si `variantsEnabled = false`, una variante implícita por producto) ·
PaymentMethod (por tienda: kind, label, enabled, requiresReference, sortOrder) · Customer (document opcional, creditLimit) · CreditEntry (libro del fiado) ·
Supplier · Purchase/PurchaseItem · StockMovement (kardex) · StockTake/StockTakeLine (conteo físico) ·
Shift · CashMovement · Sale/SaleItem (unitCost snapshot) · Payment (methodId, kind, amount, tendered, change, reference) ·
Return/ReturnItem · AuditLog · SyncEvent (idempotencia) · Device.
Tipos de pago (`kind`): CASH, CARD_DEBIT, CARD_CREDIT, TRANSFER, YAPE, PLIN, WALLET, STORE_CREDIT, OTHER.
Estados de venta: `COMPLETED`, `VOIDED` (las "en espera" son solo locales y no existen en el servidor).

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
