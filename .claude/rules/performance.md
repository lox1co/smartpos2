---
paths:
  - "apps/mobile/**"
  - "apps/backend/src/modules/sync/**"
  - "**/db/**"
---
# Rendimiento
- Carga el skill `pos-performance`. Rutas calientes diseñadas para 50 000 productos.
- Sin `ScrollView` para listas largas, sin `OFFSET` grande, sin trabajo síncrono pesado en JS, sin consultas sin índice.
- Cambios en rutas calientes requieren medición contra `docs/PERFORMANCE.md`.
