---
name: commit
description: Divide los cambios pendientes en commits atómicos convencionales en la rama de trabajo actual. Invócalo con /commit.
disable-model-invocation: true
---
Delega en el agente `git-flow-manager`:
1. Verifica la rama: si es `main`/`master`/`develop`, crea primero una rama de trabajo desde develop (pregunta el tema si no es obvio).
2. `git status` y `git diff`: agrupa los cambios por cambio lógico y capa (contracts → core → db → backend → mobile → ui → docs).
3. Un commit por grupo, con `git add <rutas>` explícitas y mensaje `tipo(scope): descripción` (skill `conventional-commits`).
4. Muestra `git log --oneline` de lo creado. No hagas push salvo que se pida.
