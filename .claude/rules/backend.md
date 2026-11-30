---
paths:
  - "apps/backend/**"
---
# Backend
- Un módulo NestJS por dominio; controladores finos, lógica en servicios, DTOs derivados de Zod (`nestjs-zod`).
- Todo endpoint protegido por defecto; `@Public()` solo para auth. Roles con `@Roles()`.
- Multi-tenant: toda consulta filtra por `tenantId` (y `storeId` cuando aplique). Revisa esto en cada PR.
- Migraciones versionadas; nunca editar una migración ya aplicada.
- Errores con códigos estables (`PAYMENT_INSUFFICIENT`, …) que el cliente pueda interpretar.
- `TOTAL_MISMATCH` no es un rechazo: la venta se acepta, se marca y se guarda el total recalculado junto al del cliente (alerta al gerente).
- Alta de tenant/tienda/primer admin solo por script del backend (no hay endpoint público de registro).
