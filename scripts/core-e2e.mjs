// Sirve el core (TekoApp-Backend) en :3100 contra el guardian del shell, para que `/admin` acepte el token canjeado por
// core-bff. No se usa el `e2e:serve` del core: fija su propio guardian y su propio actor. Reusa su `loadE2eEnv`, con sus
// salvaguardas (solo `.env.e2e`, solo localhost), y encima pone los valores de este stack.
// Uso: `pnpm e2e:core`, con `pnpm e2e:stack` y las bases del core arriba y sembradas.
import { spawn } from 'node:child_process';
import { resolve } from 'node:path';
import { coreEnv } from './guardian/core-env.mjs';
import { readState } from './guardian/state.mjs';

const ROOT = resolve(import.meta.dirname, '..');
const BACKEND_DIR = resolve(ROOT, process.env.E2E_BACKEND_DIR ?? '../../TekoApp-Backend');

const bootstrap = [
  "require('./scripts/e2e/env').loadE2eEnv();",
  'Object.assign(process.env, JSON.parse(process.env.SHELL_E2E_CORE_ENV));',
  "require('./src/main');",
].join('');

const child = spawn(
  process.execPath,
  ['-r', 'ts-node/register', '-r', 'tsconfig-paths/register', '-e', bootstrap],
  {
    cwd: BACKEND_DIR,
    stdio: 'inherit',
    env: { ...process.env, SHELL_E2E_CORE_ENV: JSON.stringify(coreEnv(readState())) },
  },
);
for (const signal of ['SIGINT', 'SIGTERM']) process.on(signal, () => child.kill(signal));
child.on('exit', (code) => process.exit(code ?? 1));
