---
name: pos-retail-policies
description: Usa este skill al implementar ventas, pagos (solo registro), devoluciones, fiado/crédito, caja y turnos, ajustes de inventario, conteos físicos, compras, descuentos, permisos por rol o auditoría en este POS retail/bodega.
---
# Políticas de retail

Fuente de verdad: `docs/POLICIES.md` (léelo completo antes de implementar) y `docs/DOMAIN.md`.

Checklist por área:
- **Pagos**: la app solo REGISTRA. Nunca integres pasarelas ni guardes PAN/CVV. Mixto = varios `Payment`; vuelto solo en efectivo; referencia según el método.
- **Venta**: qty en milésimas, descuentos prorrateados antes del impuesto, redondeo solo si todo es efectivo, ticket `<serie>-<correlativo>` generado offline, anulación sin borrar.
- **Inventario**: stock = suma de movimientos. Todo ajuste lleva motivo, nota y usuario; sobre el umbral pide gerente. Conteo físico: sesión → diferencias → aprobación → `ADJ_COUNT`. Compras actualizan costo promedio ponderado; cada línea de venta guarda `unitCost`.
- **Devolución**: ligada a la venta original, cantidad ≤ vendida − ya devuelta, motivo obligatorio, destino reponer/merma, reembolso registrado, ticket de devolución.
- **Fiado**: libro append-only (`CHARGE`/`PAYMENT`/`ADJUSTMENT`); saldo calculado, nunca editado; límite por cliente.
- **Caja**: un turno abierto por caja; arqueo contado vs esperado (solo efectivo) con nota y umbral; turno cerrado = inmutable.
- **Permisos**: valida rol en cliente Y servidor; PIN de gerente verificado localmente (hash) y auditado.
- **Auditoría**: toda acción sensible escribe `AuditLog` en la misma transacción.
Cada regla nueva o cambiada va primero a `docs/POLICIES.md` (y su test), después al código.
