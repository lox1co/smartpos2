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
- **Build Android local en Windows (resuelto con el config plugin, ver abajo)**: el ninja de CMake 3.22.1 falla con rutas > 260 caracteres → `android/local.properties` con `cmake.dir=…/Sdk/cmake/4.1.2` + `CMAKE_POLICY_VERSION_MINIMUM=3.5` (expo-sqlite). Usuario eligió opción A (config plugin).
- security-reviewer (vuelta 1): CHANGES_REQUESTED. B1 Postgres expuesto en 0.0.0.0 → corregido a `127.0.0.1` (e2e 2/2). B2 Android `allowBackup` + permisos de plantilla → ui-engineer. `.gitignore` ampliado (pem/p8/p12/key, credentials.json, google-services.json, service accounts).
- **Build Android en Windows (reproducible)**: plugin `apps/mobile/plugins/with-windows-cmake.js` (solo `win32`; forzar `SMARTPOS_WINDOWS_CMAKE=1|0`) fija `android.cmakeVersion=4.1.2` (propiedad global de `expo-root-project`) y `-DCMAKE_POLICY_VERSION_MINIMUM=3.5` en todos los modulos. Requiere `sdkmanager "cmake;4.1.2"`. Sin `local.properties` ni variables de entorno; verificado: prebuild --clean + `pnpm --filter mobile android` OK. `android/` esta ignorado y EAS (Linux) hace su propio prebuild.
- Instalaciones de apps en **serie** (backend → mobile) para no pisar `pnpm-lock.yaml`/`node_modules`.
- qa-verifier APPROVE; security-reviewer APPROVE (vuelta 2).
- CI del PR #6 en verde (4/4). Protección de `main`/`develop`: PR obligatorio (0 aprobaciones, dueño único), 4 checks requeridos (strict), sin force-push ni borrado, conversaciones resueltas; `enforce_admins=false` para permitir los merges de release/hotfix del dueño.

## Pendientes para fases siguientes (de security-reviewer, Fase 0)
- **Fase 2 backend**: `APP_GUARD` deny-by-default con `@Public()` solo en auth/health; `ThrottlerModule` + `trust proxy` (Coolify), límites estrictos en login/refresh/PIN; `DATABASE_URL` y secretos JWT obligatorios en producción (`superRefine`); todo `@Body/@Query/@Param` con `createZodDto` + `ZodSerializerInterceptor`; límite de tamaño de body; filtro global de errores con códigos estables y sin stack; logger con redacción (`authorization`, `password`, `pin`, `refreshToken`); `tenantId` del token, nunca del body; `.catch` en `main()`. CORS apagado o con lista explícita.
- **Fase 2 Docker**: `pnpm deploy --prod`/`turbo prune`, solo `dist` + node_modules prod, sin pnpm en runtime; `.dockerignore` con `.claude`, `tools`, `apps/mobile`, `**/.npmrc`, `*.pem`, `*.keystore`; secretos de build con `--mount=type=secret`.
- **Fase 3 móvil**: pantalla de datos de prueba deshabilitada en release; deep links `smartpos://` nunca con tokens ni acciones sensibles.
- **Fase 4/10**: añadir `CAMERA` y `BLUETOOTH_CONNECT/SCAN` (`neverForLocation`) solo cuando lleguen esas funciones.
- **CI/supply chain**: fijar acciones de terceros por SHA (sobre todo `build.yml`), `eas-version` fijo, `issues.yml` con lista cerrada de áreas, proteger tags `v*`, considerar `minimumReleaseAge` en `pnpm-workspace.yaml`.
- **Hecho (usuario, 2026-11-29)**: acotar `Bash(pnpm *)` y `Bash(docker compose *)` en `.claude/settings.json` (permiten leer `.env` saltando la regla de Read) y cubrir variantes `.env.prod/.env.dev/.env.backup`.
- Fase 11: confirmar que el AAB/APK release no trae `SYSTEM_ALERT_WINDOW` (`aapt dump permissions`).
- El config plugin `with-windows-cmake` hace que `android/` generado dependa del SO; aceptable mientras `android/` siga ignorado.
