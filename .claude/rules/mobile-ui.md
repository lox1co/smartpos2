---
paths:
  - "apps/mobile/**"
---
# UI móvil
- Carga `expo:expo-overview` y `expo:expo-native-ui` (plugin oficial de Expo) antes de crear pantallas. Dev build, no Expo Go.
- Identidad: nombre `smartpos`, Android `com.loxico.smartpos` (no cambiar).
- Colores, espaciado y tipografía solo desde el tema (`useTheme`). Cero hex en componentes.
- Todo texto visible usa `t('...')`; agrega la clave en es, en y pt.
- Listas largas con FlashList; botones táctiles ≥ 48 px; uso a una mano en celular.
- Layout: `useWindowDimensions` / componentes de `ui/` adaptativos (celular vs tablet), no condicionales sueltos por pantalla.
- Los módulos exponen hooks y servicios; las pantallas de `app/` solo componen.
