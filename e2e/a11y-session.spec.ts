import { expect, expectA11y, test } from '@konnectere/e2e-kit';

// Red mínima de accesibilidad del kit (lang, title, un único main, alt, nombres accesibles y labels) sobre las pantallas
// propias del shell, con sesión simulada sin IdP (sessionStorage que leen los mocks MSW).

test('login: sin problemas básicos de accesibilidad', async ({ page }) => {
  await page.goto('/auth/login?error=login_failed');
  await expect(page.getByRole('button', { name: 'Reintentar' })).toBeVisible();
  await expectA11y(page);
});

test.describe('con sesión', () => {
  test.use({ sessionMock: 'msw', sessionPermissions: ['platform:admin'] });

  test('home, acerca de y 404: sin problemas básicos de accesibilidad', async ({ page }) => {
    await page.goto('/');
    await expect(page.getByRole('heading', { name: /Hola, / })).toBeVisible();
    await expectA11y(page);

    await page.goto('/about');
    await expect(page.getByTestId('about-version')).not.toBeEmpty();
    await expectA11y(page);

    await page.goto('/no-existe');
    await expect(page.getByText('Página no encontrada')).toBeVisible();
    await expectA11y(page);
  });
});
