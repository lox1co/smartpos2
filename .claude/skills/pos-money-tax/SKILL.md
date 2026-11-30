---
name: pos-money-tax
description: Usa este skill al calcular, mostrar o guardar importes, impuestos (IGV, IVA, VAT), monedas, redondeo o totales de una venta en este POS.
---
# Dinero e impuestos

1. Importes en enteros (unidades menores); **cantidades en enteros de milésimas (`qtyMilli`)**; tasa en puntos básicos. Descuento global prorrateado entre líneas ANTES del impuesto; redondeo en efectivo solo si todo se paga en efectivo.
2. Cálculo solo con `calcLine`/`sumLines` de `packages/core` (ver `docs/DOMAIN.md`).
3. Formato con `formatMoney(minor, currency, locale)`; parseo con `parseMoney`.
4. Al crear una venta guarda el snapshot: `currency`, `pricesIncludeTax`, `taxRateBp` por línea.
5. Si cambias una fórmula: actualiza tests de `packages/core` primero (PEN 18 % incluido, no incluido, CLP, tasa 0, múltiples líneas).
6. El servidor recalcula. Si no cuadra, **acepta y marca** la venta (`TOTAL_MISMATCH`, guarda total del cliente y del servidor, alerta al gerente): la venta ya ocurrió y no se pierde.
