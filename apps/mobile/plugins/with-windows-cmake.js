// @ts-check
/**
 * Config plugin: build Android reproducible en Windows (CMake nuevo + politica minima).
 *
 * Problemas que resuelve (solo al compilar localmente en Windows):
 *  1. El ninja de CMake 3.22.1 (el de AGP por defecto) falla con rutas > 260 caracteres
 *     (p. ej. codegen de react-native-gesture-handler dentro de un monorepo pnpm).
 *     -> `android.cmakeVersion=4.1.2` en gradle.properties; el plugin de Gradle de Expo
 *        (`expo-root-project`) lo aplica a TODOS los subproyectos Android.
 *  2. CMake 4.x rechaza `cmake_minimum_required` < 3.5 (expo-sqlite).
 *     -> `-DCMAKE_POLICY_VERSION_MINIMUM=3.5` en `defaultConfig.externalNativeBuild.cmake.arguments`
 *        de todos los modulos Android (bloque marcado en android/build.gradle).
 *
 * Requisito: CMake 4.1.2 del SDK -> `sdkmanager "cmake;4.1.2"`.
 *
 * Alcance: solo `process.platform === 'win32'`. Trade-off: el android/ generado depende del SO donde
 * se hizo el prebuild; es aceptable porque android/ esta ignorado por git y EAS (Linux) hace su
 * propio prebuild sin estos cambios. Forzar con SMARTPOS_WINDOWS_CMAKE=1 / desactivar con =0.
 */
const { withGradleProperties, withProjectBuildGradle } = require('expo/config-plugins');

const CMAKE_VERSION = '4.1.2';
const POLICY_MIN = '3.5';
const MARKER = '// @smartpos/with-windows-cmake';

const BLOCK = `
${MARKER}
allprojects {
  pluginManager.withPlugin("com.android.base") {
    android.defaultConfig.externalNativeBuild.cmake.arguments.add("-DCMAKE_POLICY_VERSION_MINIMUM=${POLICY_MIN}")
  }
}
`;

function enabled() {
  const force = process.env.SMARTPOS_WINDOWS_CMAKE;
  if (force === '1') return true;
  if (force === '0') return false;
  return process.platform === 'win32';
}

/** @type {import('expo/config-plugins').ConfigPlugin} */
const withWindowsCmake = (config) => {
  if (!enabled()) return config;

  config = withGradleProperties(config, (cfg) => {
    cfg.modResults = cfg.modResults.filter(
      (item) => !(item.type === 'property' && item.key === 'android.cmakeVersion'),
    );
    cfg.modResults.push({ type: 'property', key: 'android.cmakeVersion', value: CMAKE_VERSION });
    return cfg;
  });

  return withProjectBuildGradle(config, (cfg) => {
    if (cfg.modResults.language !== 'groovy') return cfg;
    if (!cfg.modResults.contents.includes(MARKER)) cfg.modResults.contents += BLOCK;
    return cfg;
  });
};

module.exports = withWindowsCmake;
