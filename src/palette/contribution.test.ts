/**
 * Suite: aporte opcional de los módulos al buscador (`palette` del manifest)
 * Tipo: unitaria   Prioridad: P1
 * Precondiciones: ninguna.
 */
import { afterEach, describe, expect, it, vi } from 'vitest';
import { defineModule, type KonnectereModule } from '@konnectere/contracts';
import { validateModules } from '@/modules/compose';
import { registeredModules } from '@/modules/registry';
import { readContribution } from './contribution';

vi.mock('@/auth', async () => (await import('@/test/auth-mock')).authMock);

const base = defineModule({
  id: 'crm',
  displayName: 'CRM',
  version: '1.0.0',
  basePath: '/crm',
  navigation: [],
  routes: { private: [] },
});
const withPalette = (palette: unknown) => ({ ...base, palette }) as KonnectereModule;
const action = { id: 'a', label: 'Crear', path: '/crm/new' };

afterEach(() => vi.restoreAllMocks());

describe('aporte al buscador', () => {
  it('es opcional: un módulo sin él no aporta nada', () => {
    expect(readContribution(base)).toEqual({});
  });

  it('acepta sinónimos, acciones y buscadores, y el manifest sigue siendo válido', () => {
    const search = async () => [];
    const module = withPalette({
      keywords: { crm: ['clientes'] },
      actions: [action],
      searchProviders: [{ id: 'p', label: 'Personas', search }],
    });

    expect(validateModules([module]).failures).toEqual([]);
    expect(readContribution(module)).toMatchObject({
      keywords: { crm: ['clientes'] },
      actions: [action],
      searchProviders: [{ id: 'p', search }],
    });
  });

  it.each([
    ['una ruta externa', { actions: [{ ...action, path: 'https://evil.example' }] }],
    ['una ruta sin esquema', { actions: [{ ...action, path: '//evil.example' }] }],
    ['un buscador sin función', { searchProviders: [{ id: 'p', label: 'P', search: 1 }] }],
    ['otro tipo', 'nada'],
  ])('ignora con aviso un aporte con %s', (_case, palette) => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);

    expect(readContribution(withPalette(palette))).toEqual({});
    expect(warn).toHaveBeenCalledOnce();
  });

  it('los módulos registrados aportan usuarios, crear categoría y sinónimos', () => {
    const contributions = registeredModules.map(readContribution);

    expect(contributions.flatMap((item) => item.searchProviders ?? []).map((p) => p.id)).toEqual([
      'operations-users',
      'operations-professionals',
    ]);
    expect(contributions.flatMap((item) => item.actions ?? []).map((a) => a.path)).toEqual([
      '/catalogs/categories/new',
    ]);
    expect(contributions.flatMap((item) => Object.keys(item.keywords ?? {}))).toEqual(
      expect.arrayContaining(['operations', 'finance', 'catalogs', 'teko-categories']),
    );
  });
});
