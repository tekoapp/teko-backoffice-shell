// Equivalente para Vercel de lo que hace el contenedor nginx al arrancar (docker/18-knx-config.envsh, nginx.conf y
// docker/*.inc.template): mismo env.js, mismos proxies a los BFF, mismas cabeceras. Funciones puras; el CLI está en
// scripts/vercel-output.mjs.

/** Claves de `window.__KNX_ENV__`, las mismas que lee el contenedor. */
export const RUNTIME_KEYS = [
  'APP_NAME',
  'DEFAULT_BRAND',
  'BRAND',
  'BRAND_URL',
  'DEFAULT_LOCALE',
  'SUPPORTED_LOCALES',
  'I18N_OVERRIDES_URL',
  'MF_ENABLED',
  'REMOTES_URL',
  'SENTRY_DSN',
  'ENVIRONMENT',
  'COOKIE_PREFIX',
  'GUARDIAN_CONSOLE_URL',
];

/** Prefijos de `/api` y la variable de su upstream, con los mismos valores por defecto que el contenedor. */
export function resolveUpstreams(env) {
  const api = env.API_UPSTREAM ?? '';
  const core = env.CORE_UPSTREAM || api;
  return {
    auth: env.AUTH_UPSTREAM || api,
    operations: env.OPERATIONS_UPSTREAM || core,
    finance: env.FINANCE_UPSTREAM || core,
    catalogs: env.CATALOGS_UPSTREAM || core,
  };
}

/** `env.js` con las claves que tienen valor; `null` si no hay ninguna (se deja el del build). */
export function renderEnvJs(env) {
  const entries = RUNTIME_KEYS.filter((key) => env[key]).map(
    (key) =>
      `  ${JSON.stringify(key)}: ${JSON.stringify(String(env[key]).replace(/[\r\n]/g, ''))},`,
  );
  if (entries.length === 0) return null;
  return [
    '// Generado en el build de Vercel desde variables de entorno. No editar.',
    'window.__KNX_ENV__ = {',
    ...entries,
    '};',
    '',
  ].join('\n');
}

/** Orígenes extra para la CSP: los de `remotes.json` y `CSP_EXTRA_ORIGINS`, como el contenedor. */
export function cspOrigins(remotes, extra = '') {
  const fromRemotes = (Array.isArray(remotes) ? remotes : [])
    .map((remote) => /^(https?:\/\/[^/"]+)/.exec(String(remote?.url ?? ''))?.[1])
    .filter(Boolean);
  const all = [...fromRemotes, ...extra.split(/\s+/)].filter((origin) =>
    /^https?:\/\/[A-Za-z0-9._:-]+$/.test(origin),
  );
  return [...new Set(all)].sort();
}

export function securityHeaders(origins) {
  const extra = origins.length > 0 ? ` ${origins.join(' ')}` : '';
  return {
    'X-Content-Type-Options': 'nosniff',
    'X-Frame-Options': 'DENY',
    'Referrer-Policy': 'strict-origin-when-cross-origin',
    'Permissions-Policy': 'camera=(), microphone=(), geolocation=()',
    'Content-Security-Policy':
      `default-src 'self'; script-src 'self'${extra}; style-src 'self' 'unsafe-inline'${extra}; ` +
      `img-src 'self' data: blob: https:; font-src 'self' data:${extra}; connect-src 'self'${extra}; ` +
      `worker-src 'self'; frame-ancestors 'none'; base-uri 'self'; form-action 'self'`,
  };
}

const NO_CACHE = 'no-cache, no-store, must-revalidate';

/** Saca las barras finales del upstream (sin regex: evita el backtracking que marca sonarjs). */
function trimSlashes(url) {
  let end = url.length;
  while (end > 0 && url[end - 1] === '/') end -= 1;
  return url.slice(0, end);
}

/** `config.json` de la Build Output API v3: cabeceras, proxies a los BFF y fallback de la SPA. */
export function buildRoutesConfig(env, remotes = []) {
  const headers = securityHeaders(cspOrigins(remotes, env.CSP_EXTRA_ORIGINS));
  const upstreams = resolveUpstreams(env);
  const proxies = Object.entries(upstreams)
    .filter(([, upstream]) => upstream)
    .map(([prefix, upstream]) => ({
      src: `^/api/${prefix}/(.*)$`,
      dest: `${trimSlashes(upstream)}/api/${prefix}/$1`,
    }));
  const api = env.API_UPSTREAM
    ? [{ src: '^/api/(.*)$', dest: `${trimSlashes(env.API_UPSTREAM)}/api/$1` }]
    : [];
  return {
    version: 3,
    routes: [
      { src: '^/(.*)$', headers, continue: true },
      {
        src: '^/assets/(.*)$',
        headers: { 'Cache-Control': 'public, max-age=31536000, immutable' },
        continue: true,
      },
      {
        src: '^/(index\\.html|config/env\\.js|.*(remoteEntry.*\\.js|mf-manifest\\.json|remotes\\.json|brand\\.json|i18n-overrides\\.json))$',
        headers: { 'Cache-Control': NO_CACHE },
        continue: true,
      },
      ...proxies,
      ...api,
      // Sin upstream, `/api/*` responde 404 como en nginx (no cae en index.html).
      { src: '^/api/.*$', status: 404 },
      { handle: 'filesystem' },
      { src: '^/(.*)$', dest: '/index.html', headers: { 'Cache-Control': NO_CACHE } },
    ],
  };
}
