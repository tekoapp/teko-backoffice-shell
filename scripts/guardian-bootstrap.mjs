// Deja listo el stack local del e2e real: compose (guardian + bases), recurso, roles, cliente y usuarios en guardian,
// y el .env de auth-bff. Idempotente y sin navegador. Uso: `pnpm e2e:stack` (con auth-bff clonado al lado).
import { execFileSync, execSync } from 'node:child_process';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { parseEnv } from 'node:util';
import { adminApi } from './guardian/admin-api.mjs';
import { setEnvValues } from './guardian/env-file.mjs';
import { enrollUsers, provision } from './guardian/provision.mjs';
import {
  COMPOSE_ENV_FILE,
  STATE_FILE,
  ensureComposeEnv,
  readState,
  readUsedSteps,
  writeState,
  writeUsedSteps,
} from './guardian/state.mjs';

const ISSUER = 'http://localhost:8090';
/** Dev (5173, el que usa el e2e real) y preview de e2e (5300). */
const ORIGINS = ['http://localhost:5173', 'http://localhost:5300'];
const ADMIN_EMAIL = 'admin@tekoapp.test';
const ROOT = resolve(import.meta.dirname, '..');
const AUTH_BFF_DIR = resolve(ROOT, process.env.E2E_AUTH_BFF_DIR ?? '../teko-backoffice-auth-bff');

function composeUp() {
  ensureComposeEnv(ADMIN_EMAIL);
  execFileSync(
    'docker',
    [
      'compose',
      '--env-file',
      COMPOSE_ENV_FILE,
      '-f',
      resolve(ROOT, 'e2e/docker-compose.e2e.yml'),
      'up',
      '-d',
      '--wait',
      '--wait-timeout',
      '240',
    ],
    { stdio: 'inherit' },
  );
}

/** `.env` de auth-bff: la plantilla del repo con el cliente recién registrado. */
function writeAuthBffEnv({ clientId, clientSecret }) {
  const target = resolve(AUTH_BFF_DIR, '.env');
  const source = readFileSync(
    existsSync(target) ? target : resolve(AUTH_BFF_DIR, '.env.template'),
    'utf8',
  );
  writeFileSync(
    target,
    setEnvValues(source, {
      AUTH_GUARDIAN_CLIENT_ID: clientId,
      AUTH_GUARDIAN_CLIENT_SECRET: clientSecret,
      // Las corridas repiten el login muchas veces desde la misma IP.
      RATE_LIMIT_AUTH_MAX: '1000',
    }),
  );
}

/** Compila auth-bff (el e2e solo lo arranca) y aplica sus migraciones. */
function prepareAuthBff() {
  const env = parseEnv(readFileSync(resolve(AUTH_BFF_DIR, '.env'), 'utf8'));
  for (const command of ['pnpm build', 'pnpm db:migrate']) {
    execSync(command, { cwd: AUTH_BFF_DIR, env: { ...process.env, ...env }, stdio: 'inherit' });
  }
}

async function main() {
  composeUp();
  const compose = parseEnv(readFileSync(COMPOSE_ENV_FILE, 'utf8'));
  const state = readState();
  const used = readUsedSteps();
  const admin = {
    email: compose.GUARDIAN_SEED_ADMIN_EMAIL,
    password: compose.GUARDIAN_SEED_ADMIN_PASSWORD,
    ...(state.admin?.totpSecret ? { totpSecret: state.admin.totpSecret } : {}),
  };
  // El secreto TOTP se guarda apenas se enrola: sin él no se puede volver a entrar.
  const remember = () => {
    writeState({ ...state, issuer: ISSUER, admin });
    writeUsedSteps(used);
  };
  let api;
  try {
    api = await adminApi({ issuer: ISSUER, account: admin, used });
  } finally {
    remember();
  }
  const result = await provision(api, { origins: ORIGINS, state });
  Object.assign(state, result);
  remember();
  try {
    await enrollUsers({
      issuer: ISSUER,
      clientId: result.clientId,
      redirectUri: `${ORIGINS[0]}/api/auth/v1/callback/guardian`,
      accounts: result.users,
      used,
    });
  } finally {
    remember();
  }
  writeAuthBffEnv(result);
  prepareAuthBff();
  console.log(`guardian listo en ${ISSUER}; secretos en ${STATE_FILE}`);
}

await main();
