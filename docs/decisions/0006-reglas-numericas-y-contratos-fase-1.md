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
