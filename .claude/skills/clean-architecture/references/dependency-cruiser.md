# Reglas de capas con dependency-cruiser (`.dependency-cruiser.cjs`)

```js
module.exports = {
  forbidden: [
    { name: 'domain-puro', severity: 'error',
      from: { path: '/modules/[^/]+/domain/' },
      to: { path: '/(application|infrastructure|presentation)/|^node_modules/(expo|drizzle|@nestjs|react)' } },
    { name: 'application-no-infra', severity: 'error',
      from: { path: '/modules/[^/]+/application/' },
      to: { path: '/(infrastructure|presentation)/|^node_modules/(expo|drizzle|@nestjs|react)' } },
    { name: 'presentation-no-infra', severity: 'error',
      from: { path: '/modules/[^/]+/presentation/' }, to: { path: '/infrastructure/' } },
    { name: 'modulos-aislados', severity: 'error',
      from: { path: '/modules/([^/]+)/' }, to: { path: '/modules/(?!\\1/)[^/]+/(infrastructure|application)/' } },
    { name: 'packages-no-apps', severity: 'error', from: { path: '^packages/' }, to: { path: '^apps/' } },
  ],
  options: { tsConfig: { fileName: 'tsconfig.base.json' }, doNotFollow: { path: 'node_modules' } },
};
```
Script: `"arch": "depcruise apps packages --config .dependency-cruiser.cjs"` y añádelo a `pnpm lint` y CI.
(Ajusta los patrones a las rutas reales y verifica que las reglas detectan una violación de prueba.)
