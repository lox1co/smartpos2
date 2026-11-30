---
paths:
  - "packages/core/**"
  - "packages/contracts/**"
  - "**/checkout/**"
  - "**/sales/**"
---
# Dinero e impuestos
- Importes: `number` entero en unidades menores; cantidades: entero en milésimas (`qtyMilli`). Prohibido `parseFloat` para cálculos; solo para parsear entrada de usuario y redondear de inmediato.
- Usa `calcLine`/`sumLines` de `packages/core`. No reimplementes fórmulas de impuestos en componentes ni controladores.
- Decimales por moneda vía `Intl.NumberFormat(...).resolvedOptions()`.
- Toda función nueva de dinero lleva tests de borde (0, redondeo .5, cantidades fraccionarias, CLP/KWD).
