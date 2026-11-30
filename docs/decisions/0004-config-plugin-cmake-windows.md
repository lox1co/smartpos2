# 0004. Config plugin de CMake para compilar Android en Windows

- Estado: aceptada
- Fecha: 2026-11-29
- Fase: 0 (cimientos, móvil)

## Contexto

El CMake 3.22.1 que trae el SDK de Android falla con Ninja cuando las rutas superan 260 caracteres, lo que ocurre al compilar `expo-sqlite` en esta PC con Windows. Hay que compilar en local para el development build. Se evaluaron dos caminos: `android/local.properties` manual con `cmake.dir` y `CMAKE_POLICY_VERSION_MINIMUM=3.5`, o un config plugin reproducible. El usuario eligió la opción A (config plugin).

## Decisión

Plugin `apps/mobile/plugins/with-windows-cmake.js`:

- Solo se activa en `win32`. Se puede forzar con `SMARTPOS_WINDOWS_CMAKE=1|0`.
- Fija `android.cmakeVersion=4.1.2` (propiedad global de `expo-root-project`).
- Añade `-DCMAKE_POLICY_VERSION_MINIMUM=3.5` en todos los módulos.
- Requiere `sdkmanager "cmake;4.1.2"` instalado.

No se usa `local.properties` ni variables de entorno.

## Consecuencias

- `android/` generado depende del sistema operativo; es aceptable mientras `android/` siga en `.gitignore` y EAS (Linux) haga su propio prebuild.
- Cualquier cambio de versión de CMake se hace en el plugin, no a mano.
- Pendiente: al llegar la Fase 11, el build de release no debe traer permisos de más (ver handoff de Fase 0).
