# Plantillas
Se copian en la Fase 0, cuando existan las apps:
- `eas.json` → `apps/mobile/eas.json` (perfiles development/preview/production, `versionCode` autoincrementado en remoto). Verifica la versión mínima de EAS CLI.
- `backend.Dockerfile` → `apps/backend/Dockerfile` (lo usa `.github/workflows/build.yml`).
Secretos de GitHub necesarios: `EXPO_TOKEN`.
