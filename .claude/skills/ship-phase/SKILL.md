---
name: ship-phase
description: Ejecuta una fase o tarea del plan con el pipeline completo de agentes (diseño, tests, implementación, revisiones, verificación, documentación). Invócalo con /ship-phase <fase o tarea>.
disable-model-invocation: true
---
Objetivo: `$ARGUMENTS` (si es un número, es la fase de docs/PLAN.md).

**Si el objetivo es la Fase 0**, usa el *pipeline reducido* de `.claude/rules/orchestration.md` (bootstrap → implementación → commits → security → qa → docs → PR) y omite los pasos 2–3 y los revisores que no apliquen.

0. Invoca `git-flow-manager`: rama `feature/<tema>` desde develop (o `chore/`/`bugfix/` según el caso).
1. Lee docs/PLAN.md y CLAUDE.md. Crea `docs/handoffs/<fase>.md` con el objetivo y los criterios de "listo cuando".
2. Invoca `architect` (diseño). Pega tú su plan en el handoff (el architect es de solo lectura). Si VERDICT = CHANGES_REQUESTED, ajusta y repite.
3. Invoca `test-engineer`: tests rojos. Confirma que fallan por la razón correcta.
4. Invoca a los implementadores según el plan (`backend-engineer`, `ui-engineer`), en paralelo si sus archivos no se solapan.
4b. Invoca `git-flow-manager` para commits atómicos convencionales (por capa; tests + implementación juntos).
5. Obtén el diff (`git diff develop...HEAD`) y lánzalo a los revisores EN PARALELO: `solid-reviewer`, `data-integrity-guardian`, `security-reviewer`, `performance-reviewer`, `ux-reviewer` (si hubo UI) y `architect` en modo revisión.
6. Si hay BLOCKERS: reenvíalos al implementador dueño del archivo, repite 4–5 (máx. 3 vueltas, luego pregunta al usuario).
7. Invoca `qa-verifier`. Debe ejecutar de verdad typecheck, lint y tests.
8. Invoca `docs-keeper`: marca la fase y registra decisiones.
9. Invoca `git-flow-manager`: push de la rama y PR a develop (o merge `--no-ff` con aprobación del usuario).
10. Resume al usuario: rama, commits, veredicto de cada agente y riesgos pendientes.
