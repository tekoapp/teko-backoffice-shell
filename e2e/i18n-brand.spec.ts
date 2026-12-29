import { expect, setRuntimeEnv, test } from '@konnectere/e2e-kit';
import type { Page } from '@playwright/test';

// Marca y textos desde la config runtime (spec i18n-marca). `window.__KNX_ENV__` se fija con un init script (ver
// federation.spec.ts: MSW registra un service worker y `page.route` no intercepta lo que éste atiende). Los JSON de marca y de
// overrides los genera prepare-dist.mjs en dist-e2e/config.

const configure = (page: Page, env: Record<string, unknown>) =>
  setRuntimeEnv(page, { APP_NAME: 'TekoApp Backoffice', ENVIRONMENT: 'e2e', ...env });

// El login con `?error` se queda en la app (sin redirigir a guardian).
const LOGIN = '/auth/login?error=login_failed';

const rootBrand = (page: Page) => page.locator('html');

test.describe('marca desde config', () => {
  test('BRAND inline: título, tokens, data-knx-brand y logo', async ({ page }) => {
    await configure(page, {
      BRAND: {
        id: 'inline-co',
        name: 'Inline Co',
        title: 'Inline Portal',
        logoUrl: '/favicon.ico',
        light: { primary: 'oklch(0.5 0.2 30)' },
      },
    });
    await page.goto(LOGIN);
    await expect(rootBrand(page)).toHaveAttribute('data-knx-brand', 'inline-co');
    await expect(page).toHaveTitle('Inline Portal');
    // `<style>` no es visible: se lee su textContent.
    await expect
      .poll(() =>
        page.evaluate(
          () => document.querySelector('style[data-knx-brand-style]')?.textContent ?? '',
        ),
      )
      .toContain('oklch(0.5 0.2 30)');
  });

  test('BRAND_URL: descarga el JSON y aplica la marca', async ({ page }) => {
    await configure(page, { BRAND_URL: '/config/brand-acme.json' });
    await page.goto(LOGIN);
    await expect(rootBrand(page)).toHaveAttribute('data-knx-brand', 'acme');
    await expect(page).toHaveTitle('Acme Portal');
  });

  test('si hay BRAND y BRAND_URL gana BRAND', async ({ page }) => {
    await configure(page, {
      BRAND: { id: 'gana-inline', name: 'Inline' },
      BRAND_URL: '/config/brand-acme.json',
    });
    await page.goto(LOGIN);
    await expect(rootBrand(page)).toHaveAttribute('data-knx-brand', 'gana-inline');
  });

  test('marca inválida o inexistente: log y marca por defecto, la app arranca', async ({
    page,
    problems,
  }) => {
    await configure(page, { BRAND_URL: '/config/brand-invalid.json' });
    await page.goto(LOGIN);
    await expect(page.getByRole('button', { name: 'Reintentar' })).toBeVisible();
    await expect(rootBrand(page)).toHaveAttribute('data-knx-brand', 'default');
    await expect(page).not.toHaveTitle('Evil Portal');
    expect(
      problems.some((text) => text.startsWith('console:') && text.includes('marca inválida')),
    ).toBe(true);

    await configure(page, { BRAND_URL: '/config/no-existe.json' });
    await page.goto(LOGIN);
    await expect(rootBrand(page)).toHaveAttribute('data-knx-brand', 'default');
  });
});

test.describe('idioma y overrides', () => {
  test.use({ sessionMock: 'msw', sessionPermissions: ['platform:admin'] });

  test('el menú se re-traduce al cambiar de idioma y la elección persiste', async ({
    page,
    shell,
  }) => {
    await configure(page, { DEFAULT_LOCALE: 'es' });
    await page.goto('/');
    const nav = page.getByRole('navigation', { name: 'Navegación principal' });
    await expect(nav.getByText('Inicio')).toBeVisible();
    await expect(nav.getByRole('link', { name: 'Finanzas' })).toBeVisible();

    await shell.setLanguage('English');
    const navEn = page.getByRole('navigation', { name: 'Main navigation' });
    await expect(navEn.getByText('Home')).toBeVisible();
    await expect(navEn.getByRole('link', { name: 'Finance' })).toBeVisible();
    await expect(navEn.getByRole('link', { name: 'Operations' })).toBeVisible();
    await expect(page.locator('html')).toHaveAttribute('lang', 'en');

    await page.reload();
    await expect(page.getByRole('navigation', { name: 'Main navigation' })).toBeVisible();
    await expect(page.locator('html')).toHaveAttribute('lang', 'en');
  });

  test('DEFAULT_LOCALE=en arranca en inglés sin elección guardada', async ({ page }) => {
    await configure(page, { DEFAULT_LOCALE: 'en', SUPPORTED_LOCALES: 'es,en' });
    await page.goto('/');
    await expect(page.locator('html')).toHaveAttribute('lang', 'en');
  });

  test('overrides del operador: renombran el menú del módulo y el del shell', async ({ page }) => {
    await configure(page, {
      DEFAULT_LOCALE: 'es',
      I18N_OVERRIDES_URL: '/config/i18n-overrides.json',
    });
    await page.goto('/');
    const nav = page.getByRole('navigation', { name: 'Navegación principal' });
    await expect(nav.getByText('Portada')).toBeVisible();
    await expect(nav.getByRole('link', { name: 'Reembolsos' })).toBeVisible();
    await expect(nav.getByText('Finanzas')).toHaveCount(0);
  });

  test('overrides inexistentes: se usan los textos base', async ({ page }) => {
    await configure(page, { I18N_OVERRIDES_URL: '/config/no-existe.json', DEFAULT_LOCALE: 'es' });
    await page.goto('/');
    const nav = page.getByRole('navigation', { name: 'Navegación principal' });
    await expect(nav.getByRole('link', { name: 'Finanzas' })).toBeVisible();
  });
});
