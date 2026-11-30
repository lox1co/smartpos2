---
paths:
  - "**/checkout/**"
  - "**/sales/**"
  - "**/inventory/**"
  - "**/returns/**"
  - "**/credit/**"
  - "**/cash-register/**"
  - "**/payments/**"
---
# Reglas de negocio retail
- Carga el skill `pos-retail-policies` y lee `docs/POLICIES.md` antes de tocar estas carpetas.
- Pagos: solo registro; jamás datos de tarjeta. Stock = suma de movimientos. Fiado = libro append-only. Turnos cerrados inmutables.
- Toda acción sensible audita y valida permisos en cliente y servidor.
