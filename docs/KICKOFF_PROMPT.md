# Cómo arrancar con Claude Code

## 0. Requisitos (una sola vez)
- **Node 26 LTS** (`.nvmrc`), **pnpm** instalado aparte (`npm i -g pnpm`; Node 26 ya no trae corepack), Git, `gh`, Docker, Android Studio (emulador) y, idealmente, un celular Android real de gama media.
- Claude Code instalado. Cuenta de GitHub y un repo vacío; cuenta de Expo (para `EXPO_TOKEN`).

## 1. Preparar la carpeta
```bash
mkdir pos-monorepo && cd pos-monorepo
# copia aquí TODO el contenido del kit (incluye carpetas ocultas: .claude, .github, .husky)
claude plugin install expo@claude-plugins-official     # skills y MCP oficiales de Expo
claude
```
Dentro de Claude Code: `/context` (deben cargarse CLAUDE.md y las reglas) y comprueba que ves los agentes y los skills `pos-*`.
No hagas `git init` a mano: lo hace el agente `git-flow-manager` en la Fase 0.

## 2. Primer mensaje (sin escribir código todavía)
> Lee CLAUDE.md, docs/PRD.md, docs/POLICIES.md, docs/DOMAIN.md, docs/PLAN.md, docs/GIT.md, docs/UX.md, docs/PERFORMANCE.md y docs/AGENTS.md,
> y revisa .claude/agents, .claude/skills y .claude/rules. No escribas código. Dame: (1) un resumen de 10 líneas de lo que vamos a construir,
> (2) los riesgos que ves, (3) las dudas que necesites resolver antes de la Fase 0. Verifica con la documentación oficial cuál es el Expo SDK estable más nuevo.

Responde sus dudas y, cuando estés conforme:

## 3. Fase 0
> `/ship-phase 0`

(Equivale a: ejecuta la Fase 0 de docs/PLAN.md con el flujo completo de agentes. Primero git-flow-manager inicializa el repo, `develop` y la rama de trabajo.)
Cuando termine, verifica tú: `pnpm typecheck && pnpm lint && pnpm arch && pnpm test`, `node scripts/git/selftest.mjs` y que la app abra en el emulador.

## 4. Configurar GitHub (tú, una vez en el remoto)
- Protege `main` y `develop` (PR obligatorio, checks de CI requeridos, sin force-push ni borrado).
- Secretos: `EXPO_TOKEN`. Activa Issues y Dependabot.
- Crea un primer issue con la plantilla "Tarea del plan" para comprobar el etiquetado automático.

## 5. Fases siguientes (una por sesión; `/clear` entre fases)
> `/ship-phase 1` · `/ship-phase 2` · … · `/ship-phase 11`

Antes de cada una puedes pedir: "Resume el estado de la fase N y qué decisiones necesitas de mí".

## 6. Iterar el diseño (cuando quieras)
> Mejora la pantalla de venta: [qué no te gusta / cómo la imaginas]. Propón 2 alternativas, valida con ux-reviewer y muéstrame cuál recomiendas.

## 7. Versiones
- Prueba interna: `/release 0.1.0` → tag `v0.1.0-rc.1` → build `preview` en EAS (GitHub Actions `Build`).
- Producción: aprueba el merge a `main` → tag `v0.1.0` → build `production`, imagen del backend y GitHub Release.
- Urgencias: `/hotfix "descripción"`.

## Consejos
- Si Claude propone cambiar el stack o saltarse una regla, que lo justifique y actualice CLAUDE.md solo si tú apruebas.
- Mantén CLAUDE.md corto (< 200 líneas): procedimientos en skills, reglas por carpeta en `.claude/rules`.
- Si un hook bloquea algo, es la política funcionando: pídele a Claude que corrija la causa, no que lo evite.
