# Equipo de agentes

| Agente | Rol | Escribe código | Modelo |
|---|---|---|---|
| architect | Diseño, límites de módulos, contratos, revisión de arquitectura | No | opus |
| test-engineer | TDD, casos de borde, integración/E2E | Solo tests | sonnet |
| backend-engineer | NestJS, Drizzle/PG, sync server | apps/backend | sonnet |
| ui-engineer | Expo UI, temas, i18n, celular/tablet | apps/mobile (UI) | sonnet |
| solid-reviewer | SOLID, DRY, KISS, clean code | No | sonnet |
| data-integrity-guardian | Dinero, impuestos, outbox, idempotencia, stock | No | opus |
| security-reviewer | Auth, tenants, secretos, validación | No | opus |
| qa-verifier | typecheck, lint, tests reales | No | haiku |
| docs-keeper | PLAN, ADRs, handoffs | Solo docs | haiku |
| ux-reviewer | Intuición, belleza, accesibilidad, coherencia de UI | No | sonnet |
| performance-reviewer | Benchmarks y presupuestos de rendimiento (50k productos) | Solo scripts de bench | opus |
| git-flow-manager | Ramas Git-Flow, commits convencionales, releases, hotfixes, tags, versiones | Solo git, CHANGELOG y versiones | sonnet |

## Cómo "hablan" entre sí
Un subagente solo responde a quien lo llamó. La coordinación va por el orquestador y por `docs/handoffs/<fase>.md`:

```
            ┌──────────── orquestador (sesión principal) ────────────┐
git-flow (rama) → architect → test-engineer → backend/ui-engineer → git-flow (commits) → [solid | data-integrity | security | performance | ux] → qa-verifier → docs-keeper → git-flow (PR/merge)
     ▲                                                      │ CHANGES_REQUESTED (máx. 3 vueltas)
     └──────────────────────────────────────────────────────┘
```
Cada respuesta termina en `VERDICT / BLOCKERS / HANDOFF`, así el orquestador sabe a quién devolver cada problema.
El orquestador escribe `docs/handoffs/<fase>.md` (el architect es de solo lectura). La **Fase 0** usa un pipeline reducido (ver `.claude/rules/orchestration.md`).
`git-guard` impide que la sesión principal o cualquier agente distinto de `git-flow-manager` ejecute git que modifique el repo.

## Uso
- Una fase completa: `/ship-phase 4` (o `/ship-phase "checkout con pagos mixtos"`).
- Git: `/commit` · `/release 1.2.0` · `/hotfix "descripción"` (siempre vía git-flow-manager).
- Un agente suelto: "usa data-integrity-guardian para revisar el módulo sync".

## Opcional: agent teams (experimental)
Con equipos, los compañeros SÍ se mandan mensajes directamente y comparten lista de tareas. Está desactivado por defecto:
`export CLAUDE_CODE_EXPERIMENTAL_AGENT_TEAMS=1` (o en `settings.json` → `env`).
Úsalo para trabajo paralelo con dueños de archivos separados, por ejemplo:
> Crea un equipo: un compañero para `apps/backend/src/modules/sync`, otro para `apps/mobile/src/modules/sync` y otro revisor que
> cuestione ambos con docs/DOMAIN.md. Cada uno edita solo su carpeta y se avisan los cambios de contrato.
Cuesta más tokens y puede pisar archivos si no hay dueños claros: para el flujo normal, usa `/ship-phase`.
