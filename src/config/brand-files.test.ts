import { readFileSync } from 'node:fs';
import { brandFromConfig } from '@konnectere/ui';
import { describe, expect, it } from 'vitest';

const read = (path: string) => JSON.parse(readFileSync(path, 'utf8')) as Record<string, unknown>;

describe('marca TekoApp', () => {
  it('es válida y usa el nombre, el logo y el favicon del producto', () => {
    const source = read('brand/brand.json');

    expect(() => brandFromConfig(source)).not.toThrow();
    expect(source).toMatchObject({
      name: 'TekoApp Backoffice',
      logoUrl: '/brand/logo.png',
      faviconUrl: '/favicon.ico',
    });
  });

  it('la copia que sirve la app es idéntica a brand/brand.json', () => {
    expect(read('public/config/brand.json')).toEqual(read('brand/brand.json'));
  });
});
