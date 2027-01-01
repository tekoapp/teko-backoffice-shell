import { screen, within } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { Permission } from '@konnectere/contracts';
import { renderShell } from '@/test/render';
import { setSession } from '@/test/auth-mock';
import {
  buildNavigation,
  filterNavigation,
  flattenNavigation,
  permissionIndex,
  requiredPermissionFor,
  validateModules,
} from './compose';
import { registeredModules } from './registry';

vi.mock('@/auth', async () => (await import('@/test/auth-mock')).authMock);

const paths = (granted: Permission[]) =>
  flattenNavigation(filterNavigation(buildNavigation(registeredModules), granted)).map(
    (item) => item.path,
  );

describe('composición con los módulos del backoffice', () => {
  it('registra auth y los tres grupos, con manifests válidos', () => {
    const { modules, failures } = validateModules(registeredModules);

    expect(failures).toEqual([]);
    expect(modules.map((m) => m.id)).toEqual(['auth', 'operations', 'finance', 'catalogs']);
  });

  it('ordena el menú como Operación, Finanzas y Catálogos', () => {
    expect(buildNavigation(registeredModules).map((item) => item.label)).toEqual([
      'Operación',
      'Usuarios',
      'Finanzas',
      'Catálogos',
    ]);
  });

  it('platform:admin ve los tres grupos', () => {
    expect(paths(['platform:admin'])).toEqual([
      '/operations',
      '/operations/users',
      '/finance',
      '/catalogs',
      '/catalogs/categories',
    ]);
  });

  it('cada permiso habilita solo su grupo', () => {
    expect(paths(['teko:dashboard.read'])).toEqual(['/operations']);
    expect(paths(['teko:user.read'])).toEqual(['/operations/users']);
    expect(paths(['teko:payments-refund.manage'])).toEqual(['/finance']);
    expect(paths(['teko:categories.read'])).toEqual(['/catalogs', '/catalogs/categories']);
  });

  it('las rutas de cada grupo exigen su permiso', () => {
    const index = permissionIndex(buildNavigation(registeredModules));

    expect(requiredPermissionFor('/operations', index)).toBe('teko:dashboard.read');
    expect(requiredPermissionFor('/finance', index)).toBe('teko:payments-refund.manage');
    expect(requiredPermissionFor('/catalogs', index)).toBe('teko:categories.read');
  });

  it('el shell renderiza el menú real según los permisos', async () => {
    setSession(['teko:payments-refund.manage']);

    renderShell({ modules: [...registeredModules] });

    const nav = await screen.findByRole('navigation', { name: 'Navegación principal' });
    expect(within(nav).getByText('Finanzas')).toBeInTheDocument();
    expect(within(nav).queryByText('Operación')).not.toBeInTheDocument();
    expect(within(nav).queryByText('Catálogos')).not.toBeInTheDocument();
  });
});

beforeEach(() => setSession(['platform:admin']));
