---
name: pos-offline-sync
description: Usa este skill al implementar o modificar ventas offline, la cola outbox, push/pull de sincronización, idempotencia, reintentos, detector de red o tareas en segundo plano.
---
# Offline-first y sincronización

Flujo estándar de una acción de negocio:
1. Transacción SQLite: escribe la entidad + movimiento de stock + fila `outbox` (id = UUID v7 del evento).
2. Llama `runSync()` sin `await` bloqueante; si no hay red, queda en cola.
3. `push`: lotes FIFO ≤ 20; marca `done` los `ok`/`duplicate`; ante `error` incrementa `attempts`, guarda `lastError`, detiene el lote y reintenta con backoff; tras 5 fallos pasa a `failed` (visible al gerente, reintentable a mano) y **la cola continúa** con el siguiente evento.
   `TOTAL_MISMATCH` no es `error`: el servidor acepta la venta marcada y responde `ok`.
4. `pull` **paginado por colección**: `GET /sync/pull?collection=&cursor=&limit=500`; cada página se aplica en UNA transacción y se guarda el cursor `(updatedAt,id)` por colección (reanudable, con progreso en UI); `deletedAt` desactiva localmente.
5. Servidor: transacción por evento, tabla `SyncEvent` para idempotencia, recalcula totales, genera `StockMovement`.

Checklist de un evento nuevo: contrato Zod → handler backend → productor móvil → test E2E (offline → online → reenvío sin duplicar).
Referencia de contratos y reglas: `docs/DOMAIN.md`.
