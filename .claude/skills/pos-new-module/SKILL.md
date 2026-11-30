---
name: pos-new-module
description: Usa este skill al crear un módulo o funcionalidad nueva (catálogo, caja, inventario, reportes, impresión, etc.) en el móvil y/o el backend, para respetar la estructura del monorepo.
---
# Módulo nuevo

1. Contratos primero: esquemas Zod en `packages/contracts` (y lógica pura en `packages/core` si aplica) + tests.
2. Backend: `apps/backend/src/modules/<nombre>/{domain,application,infrastructure,presentation}` + `<nombre>.module.ts` (providers = composición), DTOs desde Zod, filtro por `tenantId`, test e2e.
3. Móvil: `apps/mobile/src/modules/<nombre>/{domain,application,infrastructure,presentation}` (skill `clean-architecture`) + tablas en `db/schema.ts` + migración (`pnpm --filter mobile db:generate`).
4. Pantallas en `apps/mobile/app/` solo componen; usan componentes adaptativos de `ui/`.
5. Si cambia datos que se sincronizan, sigue el skill `pos-offline-sync`.
6. Termina con `/verify`; los commits los hace `git-flow-manager` (`/commit`) en una rama feature.
