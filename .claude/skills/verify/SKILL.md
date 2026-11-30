---
name: verify
description: Ejecuta las comprobaciones de calidad del monorepo (typecheck, lint, tests) antes de dar una tarea por terminada o de hacer commit.
---
# Verify

Ejecuta en orden y corrige antes de continuar:
1. `pnpm typecheck`
2. `pnpm lint`
3. `pnpm test`
4. Si tocaste `apps/mobile/src/db/schema.ts`: `pnpm --filter mobile db:generate` y confirma que la migración está incluida.
5. Si tocaste contratos: confirma que backend y móvil compilan.
Resume el resultado en 3 líneas; no declares la tarea terminada con comprobaciones en rojo.
