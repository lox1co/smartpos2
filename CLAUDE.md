# POS Monorepo — memoria del proyecto

**smartpos** — POS multi-país para **tiendas retail y bodegas**: app **Android** (celular primero, tablet adaptada), offline-first, backend propio.
App `smartpos` · Android `com.loxico.smartpos` · repo `github.com/lox1co/smartpos2` · backend en la PC local por ahora, luego VPS con Coolify.
**Solo app móvil** (sin panel web). **Sin SUNAT.** **No procesa pagos: solo los registra.** Primer mercado: Perú (IGV 18 % incluido).

@docs/PLAN.md

## Documentos (léelos cuando la fase los pida; no los repitas aquí)
`docs/PRD.md` producto y decisiones · `docs/POLICIES.md` reglas de negocio · `docs/DOMAIN.md` modelo y sync · `docs/UX.md` diseño ·
`docs/PERFORMANCE.md` presupuestos · `docs/GIT.md` Git-Flow y hooks · `docs/AGENTS.md` equipo de agentes · `tools/seed/README.md` datos de prueba.

## Stack (decisiones cerradas; no cambiar sin preguntar)
- **Node 26 LTS** en todo (`.nvmrc`, `engines`, CI, Docker `node:26-alpine`). Monorepo **pnpm + Turborepo** (`packageManager` fijado), TypeScript estricto, Biome.
- Móvil: **Expo SDK 58** (React Native 0.88, New Architecture), Expo Router, **development build** (nunca Expo Go), expo-sqlite + Drizzle (FTS5 para búsqueda),
  Zustand (UI), TanStack Query (solo remoto), FlashList, Reanimated, expo-secure-store.
- Backend: **NestJS + nestjs-zod**, REST + OpenAPI, PostgreSQL 16, Drizzle (pg).
- Compartido: `packages/contracts` (Zod) y `packages/core` (lógica pura: dinero, impuestos, costos).
- Tests: Vitest (core, contracts, backend), jest-expo (móvil), Maestro (E2E). Release: EAS Build/Update. CI/CD y issues: `.github/`.
- Las versiones cambian: **verifica antes de fijar** (`npx expo install`, docs.expo.dev, `pnpm view`). Si hay un SDK de Expo más nuevo que el 58, propónlo; no lo asumas.

## Estructura
```
apps/mobile/src/{db,modules/<m>/{domain,application,infrastructure,presentation},ui,shared,app/container.ts}
apps/backend/src/{modules/<m>/{domain,application,infrastructure,presentation},db}
packages/{contracts,core}   tools/seed   templates/   scripts/{git,ci}
```

## Comandos
`pnpm i` · `pnpm dev` · `pnpm test` · `pnpm lint` · `pnpm arch` · `pnpm typecheck` · `pnpm --filter mobile android` · `docker compose up -d` ·
`node tools/seed/generate.mjs` · `node scripts/git/selftest.mjs`. Antes de dar algo por terminado: `/verify`.
Git: `/commit` · `/release X.Y.Z` · `/hotfix <problema>`. Fases: `/ship-phase <n>`.

## Reglas siempre activas
1. **Dinero = enteros en unidades menores; cantidades = enteros en milésimas.** Todo cálculo pasa por `packages/core`. Nunca `float`.
2. **Offline-first**: vender nunca espera a la red. Venta + stock + `outbox` en UNA transacción. IDs UUID v7 del cliente; servidor idempotente.
3. Cada venta guarda **snapshot** (moneda, impuesto incluido o no, tasa, costo). Las ventas no se borran: se anulan.
4. **Pagos solo registro**: nunca pasarelas ni datos de tarjeta. Stock = suma de movimientos. Fiado = libro append-only. Reglas completas en `docs/POLICIES.md`.
5. Todo se administra desde la app móvil; los permisos por rol se validan en cliente **y** servidor.
6. **Rendimiento primordial**: diseñado para 50 000 productos; sin trabajo pesado en el hilo de JS; sin regresiones sobre `docs/PERFORMANCE.md`.
7. **UI intuitiva y bonita**: móvil primero, colores solo del tema, textos con i18n (es/en/pt), estados de carga/vacío/error.
8. Validación con Zod de `packages/contracts` en ambos extremos. No se comparten tablas entre SQLite y PostgreSQL.
9. **Clean Architecture** por módulo (domain → application → infrastructure/presentation); dependencias solo hacia adentro.
10. **Git-Flow estricto**: jamás editar ni commitear en `main`/`develop`; ramas `feature|bugfix|…/<kebab>`, `release/X.Y.Z`, `hotfix/X.Y.Z`. Solo `git-flow-manager` ejecuta git. Commits atómicos convencionales; prohibido `--no-verify`.
11. Sin secretos en el repo; tokens en SecureStore; `.env` nunca se lee ni se commitea. Datos de prueba solo en dev/staging.
    La base SQLite **no se cifra** (decisión cerrada: nada de SQLCipher; no proponerlo).
12. Una fase del plan por PR, con tests. Si una decisión no está documentada, pregunta en vez de inventar.

## Cómo trabajar
- Eres el **orquestador**: delega en los subagentes de `.claude/agents/` según `.claude/rules/orchestration.md`; para fases completas usa `/ship-phase` (la Fase 0 usa el pipeline reducido).
- Lee `docs/PLAN.md`, ubica la fase actual y no te adelantes; marca casillas al terminar.
- UI móvil: primero los skills `expo:expo-overview` y `expo:expo-native-ui` (plugin oficial de Expo), luego `pos-*`. Diseño: tú propones, el usuario itera.
