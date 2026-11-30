# Orquestación de agentes

La sesión principal es el **orquestador**. Los subagentes NO hablan entre sí: solo responden a quien los invoca.
Por eso la comunicación se hace con (a) el bloque `VERDICT/BLOCKERS/HANDOFF` de cada respuesta y (b) un archivo compartido
`docs/handoffs/<fase>.md` donde el orquestador pega el plan del architect, los hallazgos y las decisiones, para que cada agente lea el mismo contexto.

Pipeline por tarea o fase (detalle en el skill `ship-phase`):
0. `git-flow-manager` → crea la rama de trabajo desde develop (nunca se trabaja en main/develop).
1. `architect` (diseño, solo lectura) → devuelve el plan; el **orquestador** lo pega en `docs/handoffs/<fase>.md`.
2. `test-engineer` → tests rojos.
3. `backend-engineer` y/o `ui-engineer` → implementan (cada uno solo en sus archivos; si no se solapan, en paralelo). **No hacen commits.**
3b. `git-flow-manager` → commits atómicos convencionales por capa (tests + implementación juntos).
4. En paralelo: `solid-reviewer`, `data-integrity-guardian`, `security-reviewer`, `performance-reviewer` (+ `ux-reviewer` si hubo UI y `architect` en modo revisión) sobre los commits.
5. Si algún VERDICT es CHANGES_REQUESTED: pasa los BLOCKERS al agente dueño del archivo, repite desde 3 (los arreglos son commits `fix`/`refactor` nuevos; no se reescribe historial). Máximo 3 vueltas; si persiste, detente y pregunta al usuario.
6. `qa-verifier` → debe dar APPROVE con comandos reales.
7. `docs-keeper` → marca la fase y registra decisiones (commit `docs(...)` por git-flow-manager).
8. `git-flow-manager` → push y PR a develop (o merge `--no-ff` con aprobación del usuario) y limpieza de la rama.

**Pipeline reducido — Fase 0 (andamiaje, sin lógica de dominio):**
0. `git-flow-manager` → bootstrap (`main`, commit inicial, `develop`) y rama `chore/repo-setup`.
1. Implementación: `backend-engineer` → raíz del monorepo (pnpm, Turborepo, tsconfig, Biome, Husky, dependency-cruiser, scripts `seed:*`) + `apps/backend` + `docker-compose.yml`;
   `ui-engineer` → `apps/mobile`. En esta fase cada implementador añade el smoke test mínimo de su paquete. Raíz primero; luego ambos en paralelo.
2. `git-flow-manager` → commits atómicos.
3. `security-reviewer` (dependencias, configuración, permisos Android, secretos). Sin solid/data-integrity/performance/ux/architect: no hay dominio, UI ni rutas calientes.
4. `qa-verifier` → APPROVE con comandos reales (incluye `node scripts/git/selftest.mjs`).
5. `docs-keeper` → marca casillas. 6. `git-flow-manager` → push y PR.

Reglas:
- Nunca declares una fase terminada sin APPROVE de qa-verifier y de los revisores aplicables.
- Un archivo = un dueño por vez. Dos agentes no editan el mismo archivo.
- Los revisores no editan; los implementadores no se auto-aprueban.
- Solo `git-flow-manager` ejecuta comandos git que modifican el repo (`git-guard` lo bloquea para la sesión principal y el resto de agentes). Merges a main y pushes a ramas protegidas requieren aprobación del usuario.
- Versiones y releases: `/release`, `/hotfix`; nunca a mano.
- Si un agente pide cambiar contratos o arquitectura, vuelve al architect antes de seguir.
