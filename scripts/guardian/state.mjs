import { randomBytes } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';

/** Carpeta gitignored con los secretos generados para el e2e local. */
export const STATE_DIR = resolve(import.meta.dirname, '../../e2e/.state');
export const STATE_FILE = resolve(STATE_DIR, 'guardian.json');
export const COMPOSE_ENV_FILE = resolve(STATE_DIR, 'compose.env');
const TOTP_FILE = resolve(STATE_DIR, 'totp-steps.json');

const readJson = (file, fallback) =>
  existsSync(file) ? JSON.parse(readFileSync(file, 'utf8')) : fallback;

function writeFile(file, content) {
  mkdirSync(STATE_DIR, { recursive: true });
  writeFileSync(file, content, { mode: 0o600 });
}

export const readState = () => readJson(STATE_FILE, {});
export const writeState = (state) => writeFile(STATE_FILE, `${JSON.stringify(state, null, 2)}\n`);
export const readUsedSteps = () => readJson(TOTP_FILE, {});
export const writeUsedSteps = (used) => writeFile(TOTP_FILE, JSON.stringify(used));

/** Contraseña aleatoria que cumple las políticas habituales (mayúsculas, dígitos y símbolos). */
export const newPassword = () => `Aa1-${randomBytes(18).toString('base64url')}`;

/** Secretos del compose: se generan una vez y deben acompañar a los volúmenes. */
export function ensureComposeEnv(adminEmail) {
  if (existsSync(COMPOSE_ENV_FILE)) return;
  const values = {
    GUARDIAN_POSTGRES_PASSWORD: randomBytes(16).toString('hex'),
    GUARDIAN_ROOT_V1: randomBytes(32).toString('hex'),
    GUARDIAN_SEED_ADMIN_EMAIL: adminEmail,
    GUARDIAN_SEED_ADMIN_PASSWORD: newPassword(),
  };
  const lines = Object.entries(values).map(([key, value]) => `${key}=${value}`);
  writeFile(COMPOSE_ENV_FILE, `${lines.join('\n')}\n`);
}
