---
paths:
  - "**/sync/**"
  - "**/outbox/**"
---
# Sincronización
- Escritura de negocio + evento `outbox` en la MISMA transacción local.
- Push en orden FIFO; ante error se detiene el lote y se reintenta con backoff. Tras 5 fallos el evento pasa a `failed` y **la cola continúa** con el siguiente.
- El handler del servidor debe ser idempotente por `event.id` y correr en una transacción de BD.
- Nunca bloquees el hilo de JS: lotes pequeños (≤ 20) y trabajo en segundo plano.
- Nuevos tipos de evento: agrégalos primero a `packages/contracts`, luego servidor, luego cliente, con test E2E.
