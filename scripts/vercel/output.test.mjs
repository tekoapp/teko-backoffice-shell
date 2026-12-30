import { describe, expect, it } from 'vitest';
import { buildRoutesConfig, cspOrigins, renderEnvJs, resolveUpstreams } from './output.mjs';

const CORE = 'https://core';

describe('resolveUpstreams', () => {
  it('usa los mismos valores por defecto que el contenedor', () => {
    expect(resolveUpstreams({ AUTH_UPSTREAM: 'https://auth', CORE_UPSTREAM: CORE })).toEqual({
      auth: 'https://auth',
      operations: CORE,
      finance: CORE,
      catalogs: CORE,
    });
    expect(resolveUpstreams({ API_UPSTREAM: 'https://api' }).finance).toBe('https://api');
  });
});

describe('renderEnvJs', () => {
  it('incluye solo las claves conocidas con valor', () => {
    const js = renderEnvJs({ APP_NAME: 'Teko', ENVIRONMENT: '', OTRA: 'x', COOKIE_PREFIX: 'tkb' });

    expect(js).toContain('"APP_NAME": "Teko",');
    expect(js).toContain('"COOKIE_PREFIX": "tkb",');
    expect(js).not.toContain('ENVIRONMENT');
    expect(js).not.toContain('OTRA');
  });

  it('devuelve null sin valores, para conservar el env.js del build', () => {
    expect(renderEnvJs({})).toBeNull();
  });
});

describe('cspOrigins', () => {
  it('junta los orígenes de los remotes y los extra, sin duplicados ni basura', () => {
    const remotes = [{ url: 'https://mfe.example.com/remoteEntry.js' }, { url: 'relativo' }];

    expect(
      cspOrigins(remotes, 'https://cdn.example.com  javascript:alert(1) https://mfe.example.com'),
    ).toEqual(['https://cdn.example.com', 'https://mfe.example.com']);
  });
});

describe('buildRoutesConfig', () => {
  const config = buildRoutesConfig({
    AUTH_UPSTREAM: 'https://auth.example.com/',
    CORE_UPSTREAM: 'https://core.example.com',
  });
  const routes = config.routes;

  it('reescribe cada prefijo de /api a su BFF conservando la ruta', () => {
    expect(routes).toContainEqual({
      src: '^/api/auth/(.*)$',
      dest: 'https://auth.example.com/api/auth/$1',
    });
    expect(routes).toContainEqual({
      src: '^/api/catalogs/(.*)$',
      dest: 'https://core.example.com/api/catalogs/$1',
    });
  });

  it('responde 404 en /api sin upstream y cae en index.html para el resto', () => {
    const filesystem = routes.findIndex((route) => route.handle === 'filesystem');

    expect(routes[filesystem - 1]).toEqual({ src: '^/api/.*$', status: 404 });
    expect(routes.at(-1)).toMatchObject({ src: '^/(.*)$', dest: '/index.html' });
  });

  it('aplica las cabeceras de seguridad a todo', () => {
    expect(routes[0].headers['X-Frame-Options']).toBe('DENY');
    expect(routes[0].headers['Content-Security-Policy']).toContain("frame-ancestors 'none'");
  });
});
