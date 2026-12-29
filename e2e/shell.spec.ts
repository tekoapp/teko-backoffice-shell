import { expect, test } from '@konnectere/e2e-kit';

test.describe('sin sesión', () => {
  test('redirige al login, que ofrece solo guardian', async ({ page, shell }) => {
    await page.goto('/');

    await expect(page).toHaveURL(/\/auth\/login/);
    await expect(page.getByText(/Continuar con guardian/)).toBeVisible();
    await expect(shell.nav()).toHaveCount(0);
  });
});

test.describe('staff con platform:admin', () => {
  test.use({ sessionMock: 'msw', sessionPermissions: ['platform:admin'] });

  test('ve el menú por grupos, cada pantalla y el enlace a guardian', async ({ page, shell }) => {
    await page.goto('/');
    await shell.expectLoggedIn({ announcements: 'keep' });

    for (const [group, heading] of [
      ['Operación', 'Panel'],
      ['Finanzas', 'Solicitudes de reembolso'],
      ['Catálogos', 'Categorías'],
    ] as const) {
      await shell.nav().getByRole('link', { name: group }).click();
      await expect(page.getByRole('heading', { name: heading })).toBeVisible();
    }
    await expect(
      shell.nav().getByRole('link', { name: 'Staff y roles (guardian)' }),
    ).toHaveAttribute('target', '_blank');
  });

  test('ruta inexistente muestra 404 propio', async ({ page }) => {
    await page.goto('/no-existe');

    await expect(page.getByText('Página no encontrada')).toBeVisible();
  });
});

test.describe('staff de solo lectura', () => {
  test.use({ sessionMock: 'msw', sessionPermissions: ['teko:dashboard.read'] });

  test('ve solo Operación y recibe 403 por URL directa', async ({ page, shell }) => {
    await page.goto('/');
    await shell.expectLoggedIn({ announcements: 'keep' });

    await expect(shell.nav().getByRole('link', { name: 'Operación' })).toBeVisible();
    await expect(shell.nav().getByText('Finanzas')).toHaveCount(0);
    await expect(shell.nav().getByText('Catálogos')).toHaveCount(0);
    await expect(shell.nav().getByText('Staff y roles (guardian)')).toHaveCount(0);

    for (const path of ['/finanzas', '/catalogos']) {
      await page.goto(path);
      await expect(page.getByText('No tenés permisos para ver esta sección')).toBeVisible();
    }
  });
});

test.describe('cierre de sesión', () => {
  test('desde el menú de usuario vuelve a exigir login', async ({ page, shell }) => {
    // Sesión sembrada una sola vez (sin `sessionMock`, que la repondría en cada navegación).
    await page.goto('/auth/login');
    await page.evaluate(() => {
      sessionStorage.setItem(
        'knx:mock:session',
        JSON.stringify({
          userId: 'u-demo',
          provider: 'guardian',
          authMethod: 'oidc',
          username: 'demo',
          displayName: 'Usuario Demo',
          roles: [],
          permissions: ['platform:admin'],
          expiresAt: Date.now() + 3_600_000,
        }),
      );
    });
    await page.goto('/');
    await shell.expectLoggedIn({ announcements: 'keep' });

    await shell.logout('Usuario Demo');

    await expect(page).toHaveURL(/\/auth\/logged-out/);
    await page.goto('/about');
    await expect(page).toHaveURL(/\/auth\/login/);
  });
});
