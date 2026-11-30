# 0006. Reglas numéricas, contratos y decisiones de la Fase 1 (core y contracts)

- Estado: aceptada
- Fecha: 2026-11-29
- Fase: 1 (`packages/core` y `packages/contracts`)

## Contexto

La Fase 1 fija la aritmética de dinero y cantidades, los impuestos, el prorrateo, el redondeo en efectivo, el costo promedio,
las devoluciones y los esquemas Zod del cable. El architect propuso un plan con doce decisiones abiertas (D1–D12) y reglas menores.
El usuario aprobó todas según la recomendación del architect el 2026-11-29. Las reglas de negocio están en `docs/POLICIES.md`
y el modelo técnico en `docs/DOMAIN.md`; este ADR registra el porqué de cada decisión.

## Decisión

Numéricas y de negocio:

- **D1** Redondeo general half-up alejado de cero (paridad con `Math.round` del seed para positivos).
- **D2** Ajuste `cashRoundingMode: 'NEAREST' | 'DOWN'`, `DOWN` por defecto en PE. Solo aplica si todos los pagos son efectivo.
- **D3** `discountLimitCashierPct` pasa a **`discountLimitCashierBp`** (def. 500 = 5 %). Porcentajes en puntos básicos.
- **D4** Costo en **unidades menores** (MVP).
- **D5** Costo **neto, sin impuesto**; margen = Σ net − `unitCost` · cantidad.
- **D6** Costo promedio con stock ≤ 0: la compra reinicia al costo de entrada.
- **D7** Devoluciones parciales con **método acumulado**; solo la devolución total reembolsa `sale.total` con `Return.roundingAdjustment`.
- **D8** Σ pagos ≠ total en servidor: se acepta y se marca `PAYMENT_MISMATCH` (lista de revisión del gerente, como `TOTAL_MISMATCH`).
- **D9** Una sola línea `CASH` por venta.
- **D10** `reference` de pago: máx. 64 caracteres y rechaza secuencias de 13–19 dígitos que pasen Luhn (protección de PAN).
- **D11** Fechas en el cable en **epoch ms**; `timestamptz` solo dentro de PostgreSQL.
- **D12** Todo producto tiene ≥1 `ProductVariant` con `isDefault = true` e id propio; ventas, stock, compras, conteos y devoluciones referencian `variantId` (+ `productId`).

Menores aceptadas: motivo de descuento texto libre 1..200; ticket `^[A-Z0-9]{1,8}-\d{6,}$`; un solo impuesto ad-valorem por producto;
hash de PIN fuera de `contracts` hasta la Fase 2.

Arquitectura:

- `packages/core` no depende de nada (solo `Intl` y `BigInt`) y no conoce `PaymentKind`: recibe `{ cash: boolean }`.
- `packages/contracts` valida forma y rangos, **nunca** la aritmética de totales. Una venta que no cuadra pasa Zod para que el servidor la marque.
- Prorrateo global por mayor residuo (Hamilton), empate → índice menor, antes del impuesto.

## Consecuencias

- `discountLimitCashierPct` queda obsoleto. Cualquier referencia pendiente debe usar `discountLimitCashierBp`.
- Nuevo ajuste `cashRoundingMode` en la configuración de tienda; el valor por defecto depende del país (DOWN en PE).
- Las cadenas de `Intl` dependen del ICU de Node 26. En Hermes (Fase 3) hay que verificar `formatToParts` y `resolvedOptions`.
- `CORE_VERSION` viaja en el snapshot de la venta. `/release` debe mantenerlo igual a `package.json`.
- No hay cambios de tablas ni migraciones en esta fase.
- El costo en unidades menores y neto obliga a convertir en la UI y en los reportes de margen; no se muestra costo con impuesto.
- Las devoluciones parciales no aplican redondeo; el ajuste de efectivo solo se reembolsa en la devolución total (`Return.roundingAdjustment`). Hay que probarlo en el test de devoluciones.
- El PAN se detecta por heurística (Luhn sobre 13–19 dígitos); es una red de seguridad, no un sustituto de no capturar datos de tarjeta.

## Adenda — Vuelta 1 (2026-11-30)

Esta adenda corrige partes de la decisión original. D1–D12 siguen vigentes salvo lo que aquí se indica. Las decisiones del usuario del 2026-11-30 son **Q1 = A** y **Q2 = (a)**.

### Corrección de D7 (fórmula de devoluciones parciales)
- La fórmula original acumulaba el **net**. Con G=4, N=3, S=5, prev=2, q=1 daba impuesto {1, −1, 0}. El data-integrity-guardian lo detectó en 4 799 casos y Zod lo habría rechazado.
- Nueva fórmula: se acumulan **gross** e **impuesto**, con el impuesto proporcional al gross. `T = G − N`, `Gc(x) = round(G·x/S)`, `Tc(x) = G = 0 ? 0 : round(T·Gc(x)/G)`, `gross_k = Gc(prev+q) − Gc(prev)`, `tax_k = Tc(prev+q) − Tc(prev)`, `net_k = gross_k − tax_k`.
- Verificación: G=4, N=3, S=5, prev=2, q=1 → {0,0,0}. Con S=5000 y q=1000 ×5 → gross [1,1,0,1,1], tax [0,1,0,0,0], net [1,0,0,1,1]. G=0 → 0. `net > gross` → RangeError. `returnableQty(1000, 2000)` → RangeError. Los valores de los tests anteriores no cambian.
- Propiedad (tests): 2 000 líneas, `0 ≤ tax ≤ gross`, sumas exactas.

### CASH_NOT_NEEDED
- Antes, `settlePayments` devolvía `NON_CASH_OVERPAY` si el no efectivo ya cubría el total con línea `CASH`. Ahora:
  - No efectivo = total exacto y hay línea `CASH` → `CASH_NOT_NEEDED` (`SettleError`). Ej.: `[CARD 2150, cash 500]`.
  - No efectivo > total → `NON_CASH_OVERPAY`. Ej.: `[CARD 3000]` con total 2150.
- En el cable, `settlementIssues` usa `SUM_MISMATCH`, `NON_CASH_OVERPAY`, `MULTIPLE_CASH` y `CHANGE_MISMATCH`, en ese orden. Ej.: `[no efectivo 2000]` → `[SUM_MISMATCH]`; `[no efectivo 3000]` → `[SUM_MISMATCH, NON_CASH_OVERPAY]`.

### Q1 — venta con total 0 sin pagos
- Un total 0 sin pagos es válido. `settlePayments(0, [])` → ok `{payments: [], change: 0}`. `settlePayments(0, [algo])` → `NOTHING_DUE`. `settlePayments(>0, [])` → `EMPTY`. `settlementIssues(0, [])` → `[]`.
- En el cable, `payments` pasa de 1..10 a **0..10**. La regla "vacío ⇔ total = 0" no va en Zod: depende de la aritmética y, según D8, la venta se acepta y se marca `PAYMENT_MISMATCH`.
- Redondeo en efectivo: un total positivo nunca baja a 0. DOWN(7, 10) → {7, 0}; NEAREST(4, 10) → {4, 0}; NEAREST(5, 10) → {10, +5}; DOWN(10, 10) → {10, 0}; total 0 → {0, 0}.

### Q2 — signo estricto por tipo de movimiento (opción a)
- Entrada (> 0): `OPENING`, `PURCHASE`, `SALE_VOID`, `RETURN_CUSTOMER`.
- Salida (< 0): `SALE`, `RETURN_SUPPLIER`, `ADJ_DAMAGE`, `ADJ_EXPIRED`, `ADJ_LOSS`, `ADJ_INTERNAL_USE`.
- Cualquier signo distinto de 0: `ADJ_ERROR`, `ADJ_OTHER`, `ADJ_COUNT`.
- Se valida en `StockAdjustmentSchema` y `StockMovementSchema`.

### Descartado: `strictObject`
- No se adopta `z.strictObject` en `contracts`. Es decisión final. Se mantiene el comportamiento por defecto de `z.object`: las claves desconocidas se descartan al parsear.

### Diferido
- Locale y Timezone validados con `Intl` → Fase 3. Verificar en Hermes `normalize('NFKC')`, `\p{…}` con la bandera `/u`, `formatToParts` y `resolvedOptions`.
- Claves de `attributes` (formato y conteo) → Fase 4.
- Límites de body y tamaño del push (20 × 50 000 líneas; body de Express de 100 KB) → Fases 2 y 6.
- `SUPPLIER_UPSERTED` → Fase 8.
- Precio de la devolución sin ticket → Fase 9.

### Otros cambios de la vuelta 1
- `lineNo` en `SaleItem` (1..500, único por venta).
- UUID v7 del cliente en las entidades que se crean offline (lista en `DOMAIN.md`).
- `SyncMeta` en `Unit` y `TaxRate`.
- Refines de `ProductUpserted` (una sola variante `isDefault`, `productId` coincidente, ids únicos) y de `CustomerPaymentRecorded` (`kind !== 'STORE_CREDIT'`).
- Detección de PAN (algoritmo nuevo) y `plainText` sin caracteres de control (`POLICIES.md` §3).
- Límites: `approvals.max(10)`, `TicketNumber.max(32)`, `SaleReview.flags` con `max` y valores únicos.
- Devolución sin ticket: `saleItemId` opcional; `unitCost` y `taxRateBp` por línea; `approvedBy` exigido (`POLICIES.md` §5).

## Adenda — Vuelta 2 (2026-11-30)

Esta adenda se suma a la vuelta 1. D1–D12 siguen vigentes.

### Devoluciones con reembolso 0
- `Return.refunds` tiene `.max(10)` solo de forma y **no** `min(1)`. Una devolución puede reembolsar 0 (línea `{0,0,0}` por D7, o venta de total 0 por Q1). Lo detectó el data-integrity-guardian en el seguimiento.
- El servidor compara Σ `refunds` con `refundTotal`. Si no cuadran, acepta la devolución y marca la diferencia, sin rechazarla (igual que D8). El flag concreto (p. ej. `RETURN_MISMATCH`) se define en las Fases 6/9.

### `settlementIssues` valida sus entradas
- `settlementIssues` valida sus entradas con `assertSafeInt`, igual que el resto de core.

### Formatos de texto y versión (security, warning 3)
- `barcode` y `sku`: ASCII imprimible `^[\x21-\x7E]+$`, con los largos ya definidos.
- Claves y valores de `attributes`: `plainText(1, 30)` y `plainText(1, 60)`.
- `coreVersion`: semver `^\d{1,4}\.\d{1,4}\.\d{1,6}(-[0-9A-Za-z.-]{1,32})?$`.

### Límites conocidos de D10 (detección de PAN)
- **Falsos positivos**: una referencia numérica legítima se rechaza en aproximadamente el 10 % de los casos con 13 dígitos, el 57 % con 16 y el 75 % con 19 o más. Afecta a transferencias bancarias y CCI, no a Yape ni Plin.
  - Opción: probar Luhn solo en ventanas que empiecen por 2–6 (IIN). **Decide el usuario antes de la Fase 5**; hasta entonces se mantiene la regla actual.
- **Evasiones intencionales que quedan** (no es una garantía): PAN dentro de un grupo de dígitos separado de otro por el texto; separadores de 4 o más caracteres; letras (categoría L) usadas como relleno.
- Es una red de seguridad. La regla principal sigue siendo no capturar datos de tarjeta.

### Diferido
- `plainText` admite `\p{Cf}`. Se mantiene por árabe y hebreo (override bidi). Diferido.
- Fase 3: verificar en Hermes el lookahead y `matchAll`. Si `normalize` no está disponible, el filtro de PAN debe fallar cerrado.
