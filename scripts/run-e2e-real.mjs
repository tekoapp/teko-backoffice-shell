// `E2E_REAL=true playwright test` sin depender de la sintaxis del shell (también corre en Windows).
import { execSync } from 'node:child_process';

const args = process.argv.slice(2).join(' ');
execSync(`pnpm exec playwright test --workers=1 ${args}`, {
  env: { ...process.env, E2E_REAL: 'true' },
  stdio: 'inherit',
});
