export default {
  extends: ['@commitlint/config-conventional'],
  rules: {
    'scope-empty': [1, 'never'],
    'scope-enum': [2, 'always', [
      'mobile', 'backend', 'core', 'contracts', 'db', 'sync', 'sales', 'checkout', 'catalog', 'inventory',
      'cash-register', 'auth', 'settings', 'printing', 'ui', 'theme', 'i18n', 'reports',
      'deps', 'ci', 'release', 'repo', 'docs',
    ]],
    'header-max-length': [2, 'always', 100],
  },
};
