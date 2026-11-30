/** Reglas de capas (skill clean-architecture). */
const FRAMEWORKS = '^(node_modules/)?(expo|expo-.+|drizzle-orm|@nestjs|react|react-native|pg)(/|$)';
module.exports = {
  forbidden: [
    { name: 'no-circular', severity: 'error', from: {}, to: { circular: true } },
    {
      name: 'domain-puro',
      severity: 'error',
      from: { path: '/modules/[^/]+/domain/' },
      to: { path: ['/(application|infrastructure|presentation)/', FRAMEWORKS] },
    },
    {
      name: 'application-no-infra',
      severity: 'error',
      from: { path: '/modules/[^/]+/application/' },
      to: { path: ['/(infrastructure|presentation)/', FRAMEWORKS] },
    },
    {
      name: 'presentation-no-infra',
      severity: 'error',
      from: { path: '/modules/[^/]+/presentation/' },
      to: { path: '/infrastructure/' },
    },
    {
      name: 'modulos-aislados',
      severity: 'error',
      from: { path: '/modules/([^/]+)/' },
      to: { path: '/modules/(?!$1/)[^/]+/(infrastructure|application)/' },
    },
    {
      name: 'packages-no-apps',
      severity: 'error',
      from: { path: '^packages/' },
      to: { path: '^apps/' },
    },
    {
      name: 'apps-aisladas',
      severity: 'error',
      from: { path: '^apps/([^/]+)/' },
      to: { path: '^apps/(?!$1/)[^/]+/' },
    },
    {
      name: 'core-sin-dependencias',
      severity: 'error',
      from: { path: '^packages/core/' },
      to: {
        dependencyTypes: [
          'npm',
          'npm-dev',
          'npm-peer',
          'npm-optional',
          'npm-unknown',
          'npm-no-pkg',
          'unknown',
        ],
      },
    },
    {
      name: 'contracts-solo-zod',
      severity: 'error',
      from: { path: '^packages/contracts/', pathNot: '\\.(test|spec)\\.ts$' },
      to: {
        dependencyTypes: [
          'npm',
          'npm-dev',
          'npm-peer',
          'npm-optional',
          'npm-unknown',
          'npm-no-pkg',
          'unknown',
        ],
        pathNot: '(^|node_modules/)zod(/|$)',
      },
    },
    {
      name: 'core-no-contracts',
      severity: 'error',
      from: { path: '^packages/core/' },
      to: { path: '^packages/contracts/' },
    },
  ],
  options: {
    tsConfig: { fileName: 'tsconfig.base.json' },
    doNotFollow: { path: 'node_modules' },
    exclude: { path: '(^|/)(node_modules|dist|\.expo|android|ios|coverage)/' },
    moduleSystems: ['es6', 'cjs'],
  },
};
