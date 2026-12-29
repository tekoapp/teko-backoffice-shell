import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

/** Instrucciones `RUN` del Dockerfile con sus continuaciones de línea unidas. */
const runs = () =>
  readFileSync('Dockerfile', 'utf8')
    .replace(/\r\n/g, '\n')
    .replace(/\\\n/g, ' ')
    .split('\n')
    .filter((line) => line.startsWith('RUN '));

const conToken = () => runs().filter((run) => run.includes('id=npm_token'));

describe('token del registro en la imagen', () => {
  it('no queda escrito en ningún archivo de las capas', () => {
    const escrituras = runs().filter((run) => /_authToken=[^;]*>|\.npmrc(?!\*)/.test(run));

    expect(escrituras).toEqual([]);
  });

  it('llega a pnpm solo como variable de entorno del proceso', () => {
    expect(conToken().length).toBeGreaterThan(0);
    for (const run of conToken()) {
      expect(run).toContain(
        'env "npm_config_//npm.pkg.github.com/:_authToken=$(cat /run/secrets/npm_token)" pnpm',
      );
    }
  });
});
