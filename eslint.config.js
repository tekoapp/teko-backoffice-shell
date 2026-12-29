import { react } from '@konnectere/eslint-config';

export default [
  {
    ignores: [
      'dist',
      'dist-e2e',
      'dist-e2e-remote',
      'coverage',
      'playwright-report',
      'test-results',
      'node_modules',
      'public/mockServiceWorker.js',
    ],
  },
  ...react,
  {
    files: ['scripts/**/*.mjs', '*.config.{js,ts}', 'docker/**', 'e2e/**'],
    languageOptions: { globals: { process: 'readonly', console: 'readonly' } },
    rules: { 'no-console': 'off' },
  },
  {
    // Las CLIs de mantenimiento invocan git y pnpm desde el PATH del desarrollador o del runner.
    files: ['scripts/**/*.mjs'],
    rules: { 'sonarjs/no-os-command-from-path': 'off' },
  },
  {
    // Única fuente de variables de entorno: src/config/env.ts.
    files: ['src/**/*.{ts,tsx}'],
    ignores: ['src/config/env.ts', 'src/**/*.test.{ts,tsx}', 'src/vite-env.d.ts'],
    rules: {
      'no-restricted-syntax': [
        'error',
        {
          selector: "MemberExpression[object.meta.name='import'][property.name='env']",
          message: 'Prohibido leer import.meta.env: usar src/config/env.ts.',
        },
      ],
    },
  },
];
