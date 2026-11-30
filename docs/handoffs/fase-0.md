# Fase 0 — Cimientos del repo (handoff)

Pipeline reducido (`.claude/rules/orchestration.md`). Rama de trabajo: `chore/repo-setup` (desde `develop`).

## Objetivo / Listo cuando
`pnpm typecheck && pnpm lint && pnpm arch && pnpm test` pasan, CI en verde y la app abre en un emulador Android (`Medium_Phone_API_37.0`).

## Decisiones del usuario (2026-11-29)
- Repo `github.com/lox1co/smartpos2` **público** → se activa protección de `main` y `develop` (PR obligatorio, checks de CI, sin force-push ni borrado).
- **EAS / `build.yml` / `EXPO_TOKEN`: pendientes.** No ejecutar `eas init` ni configurar el secreto; copiar `templates/eas.json` sí. No bloquea el cierre de la Fase 0.
- Autoría git: la configuración global existente (`user.name` = Loxico). No reescribir.
- `.gitattributes` con `* text=auto eol=lf` incluido en el commit inicial (Windows).
- Docker disponible: `docker compose up -d` levanta PostgreSQL 16 en la Fase 0; el smoke test del backend puede comprobar la conexión.
- `core`/`contracts` siguen en TS directo; el backend se compila con un bundler (tsup/esbuild) que los incluye (también para el Dockerfile).
- Cierre: push de la rama y **PR a `develop` con `gh`**.

## Entorno verificado
Node 26.13.0 · pnpm 12.23.0 · git 2.56 · gh 2.106 (lox1co) · Docker 29.9.3 · JDK 17 · Android SDK + AVD `Medium_Phone_API_37.0`.
Expo SDK estable más nuevo: **58** (`expo@58.1.0`, RN 0.88, React 19.3.0, compileSdk 37 / targetSdk 36). SDK 59 solo canary.

## Log
- Bootstrap: rama de trabajo `chore/repo-setup` (desde `develop`); commit inicial `7ba6943`; `main` y `develop` publicadas en origin.
- Raíz (backend-engineer): pnpm 12.23.0 + turbo 2.11.13, TypeScript **6.0.3** (dependency-cruiser 18.9 no soporta TS 7: daba falso verde), Biome 2.6.9 limitado a `apps/**`, `packages/**` y config raíz (no reformatea docs/.claude/.github), vitest 5.1.2, zod 4.6.7, `.npmrc` hoisted + engine-strict. `packages/core` y `packages/contracts` mínimos (TS directo). Todo en verde + selftest OK.
- Backend (backend-engineer): Nest **11.2.12** (nestjs-zod 5.6.0 no soporta Nest 12), helmet, ZodValidationPipe, `GET /health`; build esbuild + swc (metadata de decoradores) → `dist/main.js`; `test:e2e` con `select 1`. docker-compose PG16 con `POSTGRES_PORT` (en esta PC hay un PostgreSQL de Windows en 5432 → se usa 5433). Dockerfile construye (870 MB, optimizar en Fase 2). Fix en depcruise (`\1`→`$1`). **Pendiente**: `apps/backend/.env.example` bloqueado por la regla de permisos `Read(./.env.*)`; lo decide el usuario.
- Usuario (2026-11-29): crear `.env.example` (deny de `.claude/settings.json` reducido a `.env`, `.env.local`, `.env.*.local`, `.env.{development,staging,production,test}`), detener el PostgreSQL de Windows y usar **5432** para el contenedor.
- Postgres en Docker recreado en **5432** (servicio de Windows detenido por el usuario); `test:e2e` 2/2 con BD.
- Mobile (ui-engineer): expo 58.1.0 · RN 0.88.1 · React 19.3.0 (una sola versión) · expo-router 58.0.33 (`root: "app"`, porque `src/app/container.ts` haría que Router use `src/app`) · expo-sqlite 58.0.18 (`enableFTS: true`) · expo-dev-client 58.0.22 · jest-expo 58.0.16. pnpm 12 ignora `node-linker` en `.npmrc` → `nodeLinker: hoisted` en `pnpm-workspace.yaml`. Dev build instalado y abierto en `Medium_Phone_API_37.0` con JDK 17. Docker build del backend OK con mobile en el lockfile.
- **Build Android local en Windows (no reproducible aún)**: el ninja de CMake 3.22.1 falla con rutas > 260 caracteres → `android/local.properties` con `cmake.dir=…/Sdk/cmake/4.1.2` + `CMAKE_POLICY_VERSION_MINIMUM=3.5` (expo-sqlite). `android/` está ignorado: pendiente decidir (doc, config plugin o ruta corta del repo).
- Instalaciones de apps en **serie** (backend → mobile) para no pisar `pnpm-lock.yaml`/`node_modules`.
