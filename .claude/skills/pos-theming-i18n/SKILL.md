---
name: pos-theming-i18n
description: Usa este skill al crear o modificar temas visuales (dark, light, forest, one-dark, gruvbox, etc.), tokens de color, idiomas, traducciones o ajustes de apariencia en la app móvil.
---
# Temas e idiomas

**Tema nuevo**: agrega un objeto `Theme` en `apps/mobile/src/ui/theme/themes.ts` con TODOS los tokens
(`bg, surface, surfaceAlt, border, text, textMuted, primary, onPrimary, accent, success, warning, danger`) y regístralo en `THEMES`.
Verifica contraste (texto sobre fondo ≥ 4.5:1; `onPrimary` sobre `primary`). No cambies componentes.

**Consumo**: `const { theme } = useTheme(); theme.colors.*`. Prohibidos los colores literales en componentes.
La selección (`system` o id de tema) se persiste en kv-store.

**Idioma nuevo**: crea `locales/<code>.ts` con las mismas claves que `es.ts`, regístralo en `i18n/index.ts` y en `LANGUAGES`.
Claves nuevas: agrégalas en es, en y pt en el mismo commit.
Moneda y fechas se formatean con `Intl` usando el `locale` de la tienda, no el idioma de la UI.
