# Plan de acción

Marca `[x]` al completar. Una fase = una rama `feature/*` = un PR, con tests. No avances sin cumplir "Listo cuando".
**Todas las fases (salvo la 0, sin rutas calientes) incluyen un gate de rendimiento** (`docs/PERFORMANCE.md`, `performance-reviewer`) y, si tocan UI, revisión de `ux-reviewer`.
Lee antes de cada fase: `docs/PRD.md`, `docs/POLICIES.md`, `docs/DOMAIN.md` y los docs que la fase indique.

## Fase 0 — Cimientos del repo
_Pipeline reducido (ver `.claude/rules/orchestration.md`). Remoto: `github.com/lox1co/smartpos2`._
- [x] **Git primero** (git-flow-manager): `git init -b main`, commit inicial con este kit, rama `develop`, rama `chore/repo-setup`
- [x] Node 26: `engines.node` `>=26.13 <27` y `packageManager: "pnpm@<versión verificada>"` en el `package.json` raíz (coherente con `.nvmrc` y `templates/backend.Dockerfile`); `@types/node` 26
- [x] pnpm + Turborepo (`apps/*`, `packages/*`), `tsconfig.base.json` estricto, Biome, `.npmrc` (`node-linker=hoisted` si Metro lo requiere)
- [x] Husky + commitlint + lint-staged (ver `docs/GIT.md`); `node scripts/git/selftest.mjs` en verde
- [x] `apps/mobile` con `create-expo-app` en el SDK estable más nuevo (hoy 58), Expo Router, **development build** Android, nombre `smartpos` y `android.package` `com.loxico.smartpos`; copiar `templates/eas.json`; `expo-sqlite` con FTS habilitado
- [x] `apps/backend` NestJS + nestjs-zod; `docker-compose.yml` (PostgreSQL 16; en local se usará cuando haya Docker — la Fase 0 no lo requiere para cerrar); copiar `templates/backend.Dockerfile`
- [x] `dependency-cruiser` con reglas de capas (skill `clean-architecture`) → `pnpm arch`
- [x] Una sola versión de React / React Native en todo el workspace
- [ ] GitHub: ramas protegidas, secretos (`EXPO_TOKEN`), CI/Build/Issues activos (`.github/`), scripts raíz `seed:test`/`seed:demo`/`seed:perf` (ver `tools/seed/README.md`) y `pnpm seed:test` genera un dataset en `tools/seed/out/` (ignorado por git) (hecho: scripts `seed:*`, CI en verde en el PR #6, protección de `main`/`develop`; pendiente: `EXPO_TOKEN`/EAS y Build por decisión del usuario)
- **Listo cuando**: `pnpm typecheck && pnpm lint && pnpm arch && pnpm test` pasan, CI en verde y la app abre en un emulador Android.

## Fase 1 — `packages/core` y `packages/contracts` (TDD)
- [x] core: dinero (Intl), cantidades en milésimas, impuestos (incluido/no incluido), descuentos prorrateados, redondeo en efectivo, costo promedio ponderado
- [x] contracts (Zod): config regional (incl. `variantsEnabled`), producto y **variante**, venta (con `flags`/`TOTAL_MISMATCH`), pagos, devolución, crédito, ajuste, conteo, compra, turno, eventos de sync, `Page<T>`, `PullResponse`
- [x] Casos: PEN 18 % incluido/no incluido, CLP sin decimales, tasa 0, pesables, descuento global prorrateado, redondeo, pagos mixtos, devoluciones parciales
  - Nota (cierre): cobertura de core 100 %; contratos en TS directo (sin paso de build); decisiones en `docs/decisions/0006-reglas-numericas-y-contratos-fase-1.md`.
- **Listo cuando**: cobertura de core > 95 % y contratos como TS directo (sin paso de build).

## Fase 2 — Backend base
- [ ] Esquema Drizzle (pg) según `docs/DOMAIN.md`, migraciones, seed desde un dataset de `tools/seed`
- [ ] auth (login, refresh, PIN de gerente), usuarios/roles, stores (ajustes), catálogo CRUD, medios de pago, impuestos, unidades
- [ ] Endpoints de listado con paginación por cursor; guards globales, throttling, helmet, OpenAPI desde Zod
- [ ] Script `tenant:create` (tenant, tienda, cajas, primer OWNER); sin registro público
- [ ] Script `test:e2e` (Vitest + BD de prueba)
- **Listo cuando**: e2e de login, permisos por rol, ajustes y catálogo paginado (50 000 productos).

## Fase 3 — Móvil base
- [ ] `db/` (SQLite + Drizzle, migraciones, FTS5 de productos), providers (Theme, i18n, Query), contenedor de dependencias
- [ ] Temas (8 + sistema), i18n (es/en/pt), navegación adaptativa celular/tablet, login (siempre online) + sesión que sigue activa offline, PIN de gerente, control de permisos por rol
- [ ] Ajustes: moneda, impuesto incluido sí/no, nombre del impuesto, medios de pago, redondeo, idioma, tema
- [ ] Pantalla **solo en dev/staging**: "Cargar datos de prueba" desde un dataset (`tools/seed`)
- **Listo cuando**: cambiar moneda/tema/idioma responde al instante, sin red, con 50k productos cargados.

## Fase 4 — Catálogo, clientes e importación
- [ ] Productos (lista paginada, detalle, edición), **variantes opcionales** (activables por tienda; atributos, código y stock por variante), categorías, unidades, código de barras (cámara + escáner teclado)
- [ ] **Importación masiva CSV** con vista previa, validación por fila y errores exportables (procesada por lotes)
- [ ] Clientes (documento opcional, límite de crédito)
- [ ] `tools/seed`: variantes (talla/color) en el perfil `retail`, con su auto-validación
- **Listo cuando**: importar 10 000 filas sin congelar la UI; búsqueda ≤ 100 ms en 50k.

## Fase 5 — Venta y registro de pagos
- [ ] Carrito, descuentos (límites y PIN de gerente), ventas en espera, productos por peso
- [ ] Cobro: pago mixto, Yape/Plin/transferencia/tarjeta/crédito de tienda, vuelto, redondeo en efectivo, referencia por método
- [ ] `CreateSale` transaccional (venta + stock + outbox), numeración de ticket offline, anulación
- **Listo cuando**: se vende en modo avión; cobro completo ≤ 300 ms; sin pérdida de datos tras matar la app.

## Fase 6 — Sincronización
- [ ] Push por lotes FIFO + backoff + `failed` **sin bloquear la cola**; **pull paginado por colección con cursor, reanudable y con progreso**
- [ ] Backend: ingesta idempotente de todos los eventos, recálculo de totales (si no cuadra: aceptar y marcar `TOTAL_MISMATCH` + lista de revisión del gerente), movimientos de stock/crédito/caja
- [ ] Indicador de estado y pantalla de eventos fallidos; tarea en segundo plano
- **Listo cuando**: E2E vender offline → reconectar → servidor refleja todo; reenviar un lote no duplica; sync de 50k reanudable.

## Fase 7 — Caja
- [ ] Turnos, ingresos/egresos, arqueo con diferencias y aprobación, reporte de cierre
- **Listo cuando**: el cierre cuadra con ventas, devoluciones y movimientos por medio de pago.

## Fase 8 — Inventario
- [ ] Kardex, **ajustes con motivo y umbral de aprobación**, **conteo físico** (sesión, diferencias, aprobación), compras/ingreso con costo promedio, stock mínimo y alertas
- **Listo cuando**: stock = suma de movimientos; un conteo aprobado genera `ADJ_COUNT` correctos.

## Fase 9 — Devoluciones y crédito (fiado)
- [ ] Devolución parcial/total con política, destino (reponer/merma), reembolso registrado y ticket de devolución
- [ ] Libro del fiado, abonos, límites, estado de cuenta del cliente
- **Listo cuando**: devolver una venta a crédito reduce la deuda y el stock se ajusta según el destino.

## Fase 10 — Hardware
- [ ] Módulo `printing` (puerto + adaptador): ESC/POS **58 mm y 80 mm**, Bluetooth/USB/LAN, perfiles de impresora, cola de reimpresión, gaveta (pulso)
- [ ] Ticket de venta/devolución/cierre; escáner y cámara
- **Listo cuando**: se imprime en 58 y 80 mm sin deformar el ticket y una falla de impresora nunca bloquea la venta.

## Fase 11 — Reportes, calidad y release
- [ ] Reportes en la app (ventas por día/producto/cajero/medio, márgenes, stock, fiado) y exportación CSV/PDF
- [ ] Benchmarks finales con 50k productos; observabilidad (Sentry/expo-observe), backups de BD, auditoría visible
- [ ] Maestro E2E de flujos críticos; EAS Build (workflow `build.yml`), prueba interna en Google Play; seguridad del dispositivo (revocar dispositivo; SQLite **sin cifrar** por decisión)
- **Listo cuando**: build de release instalable, presupuestos de rendimiento cumplidos y E2E en verde.
