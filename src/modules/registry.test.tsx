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
    expect(modules.map((m) => m.id)).toEqual(['auth', 'operacion', 'finanzas', 'catalogos']);
  });

  it('ordena el menú como Operación, Finanzas y Catálogos', () => {
    expect(buildNavigation(registeredModules).map((item) => item.label)).toEqual([
      'Operación',
      'Finanzas',
      'Catálogos',
    ]);
  });

  it('platform:admin ve los tres grupos', () => {
    expect(paths(['platform:admin'])).toEqual(['/operacion', '/finanzas', '/catalogos']);
  });

  it('cada permiso habilita solo su grupo', () => {
    expect(paths(['teko:dashboard.read'])).toEqual(['/operacion']);
    expect(paths(['teko:payments-refund.manage'])).toEqual(['/finanzas']);
    expect(paths(['teko:categories.read'])).toEqual(['/catalogos']);
  });

  it('las rutas de cada grupo exigen su permiso', () => {
    const index = permissionIndex(buildNavigation(registeredModules));

    expect(requiredPermissionFor('/operacion', index)).toBe('teko:dashboard.read');
    expect(requiredPermissionFor('/finanzas', index)).toBe('teko:payments-refund.manage');
    expect(requiredPermissionFor('/catalogos', index)).toBe('teko:categories.read');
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
