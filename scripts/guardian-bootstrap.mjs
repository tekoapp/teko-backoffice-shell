// Deja listo el stack local del e2e real: compose (guardian + bases), recurso, roles, clientes y usuarios en guardian,
// y el .env de auth-bff y core-bff. Idempotente y sin navegador. Uso: `pnpm e2e:stack` (con los dos BFF clonados al lado).
import { execFileSync, execSync } from 'node:child_process';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { parseEnv } from 'node:util';
import { adminApi } from './guardian/admin-api.mjs';
import { AUTH_BFF_AUDIENCE } from './guardian/desired.mjs';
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
const CORE_BFF_DIR = resolve(ROOT, process.env.E2E_CORE_BFF_DIR ?? '../teko-backoffice-core-bff');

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

/** `.env` de un BFF: el que haya (o la plantilla del repo) con los valores del e2e. */
function writeEnv(directory, values) {
  const target = resolve(directory, '.env');
  const source = readFileSync(
    existsSync(target) ? target : resolve(directory, '.env.template'),
    'utf8',
  );
  writeFileSync(target, setEnvValues(source, values));
}

function writeBffEnvs({ tenantId, clientId, clientSecret, coreBff, coreBffService, coreBffApi }) {
  writeEnv(AUTH_BFF_DIR, {
    AUTH_GUARDIAN_CLIENT_ID: clientId,
    AUTH_GUARDIAN_CLIENT_SECRET: clientSecret,
    INTERNAL_AUTH_ISSUER: ISSUER,
    INTERNAL_AUTH_AUDIENCE: AUTH_BFF_AUDIENCE,
    INTERNAL_AUTH_TENANT_ID: tenantId,
    INTERNAL_AUTH_CLIENT_IDS: coreBffService.clientId,
    INTERNAL_AUTH_SESSION_CLIENT_IDS: coreBffService.clientId,
    // Las corridas repiten el login muchas veces desde la misma IP.
    RATE_LIMIT_AUTH_MAX: '1000',
  });
  writeEnv(CORE_BFF_DIR, {
    M2M_TOKEN_URL: `${ISSUER}/oauth2/token`,
    M2M_CLIENT_ID: coreBff.clientId,
    M2M_CLIENT_SECRET: coreBff.clientSecret,
    // El canje sale con las audiencias del cliente (la del core y el emisor); ver core-bff.
    M2M_AUDIENCE: '',
    AUTH_BFF_M2M_CLIENT_ID: coreBffService.clientId,
    AUTH_BFF_M2M_CLIENT_SECRET: coreBffService.clientSecret,
    CORE_API_M2M_CLIENT_ID: coreBffApi.clientId,
    CORE_API_M2M_CLIENT_SECRET: coreBffApi.clientSecret,
    // Solo en el e2e: la IP "del navegador" la fija la prueba con X-Forwarded-For.
    TRUST_PROXY: 'true',
  });
}

/** Compila los BFF (el e2e solo los arranca) y aplica las migraciones de auth-bff. */
function prepareBffs() {
  execSync('pnpm build', { cwd: CORE_BFF_DIR, stdio: 'inherit' });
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
  const result = await provision(api, { issuer: ISSUER, origins: ORIGINS, state });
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
  writeBffEnvs(result);
  prepareBffs();
  console.log(`guardian listo en ${ISSUER}; secretos en ${STATE_FILE}`);
}

await main();
