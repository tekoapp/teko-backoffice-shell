// Arma la salida de la Build Output API de Vercel a partir de `dist/` (correr después de `pnpm build`).
// Uso en el proyecto de Vercel: build command `pnpm build && node scripts/vercel-output.mjs`, sin output directory.
// Variables: las mismas que el contenedor (AUTH_UPSTREAM, CORE_UPSTREAM, ..., APP_NAME, ENVIRONMENT, CSP_EXTRA_ORIGINS).
import { cpSync, existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { buildRoutesConfig, renderEnvJs } from './vercel/output.mjs';

const ROOT = resolve(import.meta.dirname, '..');
const DIST = resolve(ROOT, 'dist');
const OUTPUT = resolve(ROOT, '.vercel/output');
const STATIC = resolve(OUTPUT, 'static');

if (!existsSync(resolve(DIST, 'index.html'))) {
  throw new Error('falta dist/index.html: correr `pnpm build` antes');
}

rmSync(OUTPUT, { recursive: true, force: true });
mkdirSync(OUTPUT, { recursive: true });
cpSync(DIST, STATIC, { recursive: true });

const env = process.env;
const envJs = renderEnvJs(env);
if (envJs) writeFileSync(resolve(STATIC, 'config/env.js'), envJs);
if (env.REMOTES_JSON)
  writeFileSync(resolve(STATIC, 'config/remotes.json'), `${env.REMOTES_JSON}\n`);

const remotesFile = resolve(STATIC, 'config/remotes.json');
const remotes = existsSync(remotesFile) ? JSON.parse(readFileSync(remotesFile, 'utf8')) : [];
writeFileSync(
  resolve(OUTPUT, 'config.json'),
  `${JSON.stringify(buildRoutesConfig(env, remotes), null, 2)}\n`,
);
console.log('salida de Vercel lista en .vercel/output');
