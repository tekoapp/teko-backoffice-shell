/**
 * Suite: buscador global (Ctrl/Cmd + K) sobre el shell simulado con MSW y la identidad de TekoApp
 * Casos: CP-BO-BUSQ-001..005
 * Tipo: e2e + capturas   Prioridad: P1
 * Precondiciones: build con `VITE_MOCKS=true` (lo arma playwright.config.ts) y sesión sembrada.
 */
import { expect, expectA11y, test } from '@konnectere/e2e-kit';
import type { Page } from '@playwright/test';

const SHOTS = 'test/qa/informes/artefactos/command-palette';

test.use({ locale: 'es-PY', sessionMock: 'msw', sessionPermissions: ['platform:admin'] });

const input = (page: Page) => page.getByRole('combobox', { name: 'Buscador' });
const option = (page: Page, name: string | RegExp) => page.getByRole('option', { name });

async function open(page: Page) {
  await expect(page.getByRole('heading', { name: /Hola, / })).toBeVisible();
  await page.keyboard.press('Control+k');
  await expect(input(page)).toBeFocused();
}

test('encuentra pantallas sin acentos, se maneja con teclado y devuelve el foco', async ({
  page,
}) => {
  await page.goto('/');
  const button = page.getByRole('button', { name: 'Buscar…' });
  await button.click();
  await input(page).fill('categorias de servicio');
  await expect(option(page, /Categorías/).first()).toBeVisible();

  await page.keyboard.press('Tab');
  await expect(input(page)).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await expect(button).toBeFocused();

  await open(page);
  await input(page).fill('crear categ');
  await page.keyboard.press('Enter');
  await expect(page).toHaveURL(/\/catalogs\/categories\/new$/);
});

test('busca usuarios y copia el correo del elegido', async ({ page, context }) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  await page.goto('/');
  await open(page);

  await input(page).fill('ana.ben');
  await option(page, /Ana Benítez/).click();

  await expect(page.getByText('Copiado: ana.benitez@example.com')).toBeVisible();
});

test('busca profesionales y muestra su estado traducido', async ({ page }) => {
  await page.goto('/');
  await open(page);

  await input(page).fill('juana');

  await expect(option(page, /Juana Ortiz.*Electricidad · Suspendido/)).toBeVisible();
});

test.describe('solo lectura', () => {
  test.use({ sessionPermissions: ['teko:dashboard.read'] });

  test('no ofrece lo que el menú no muestra ni busca usuarios', async ({ page }) => {
    await page.goto('/');
    await open(page);

    await expect(option(page, /Operación/)).toBeVisible();
    await expect(option(page, /Finanzas|Catálogos|Crear categoría|guardian/)).toHaveCount(0);
    await input(page).fill('ana');
    await expect(page.getByRole('group', { name: 'Usuarios' })).toHaveCount(0);
    await expect(page.getByRole('group', { name: 'Profesionales' })).toHaveCount(0);
  });
});

const SIZES = [
  { name: '1440', width: 1440, height: 900 },
  { name: '390', width: 390, height: 844 },
];

for (const size of SIZES) {
  for (const scheme of ['light', 'dark'] as const) {
    test(`captura ${size.name} ${scheme}: sin desborde ni faltas de accesibilidad`, async ({
      page,
    }) => {
      await page.setViewportSize(size);
      await page.emulateMedia({ colorScheme: scheme, reducedMotion: 'reduce' });
      await page.goto('/');
      await open(page);
      const shot = (state: string) =>
        page.screenshot({
          path: `${SHOTS}/${state}-${size.name}-${scheme}.png`,
          animations: 'disabled',
        });

      await expect(option(page, /Inicio/)).toBeVisible();
      await shot('empty');
      await input(page).fill('ana');
      await expect(option(page, /Mariana López/)).toBeVisible();
      // Con el diálogo abierto Radix oculta el resto a los lectores: no queda un `main` visible, y está bien.
      await expectA11y(page, { ignore: ['single-main'] });
      await shot('users');
      const overflow = await page
        .getByRole('dialog')
        .evaluate((element) => element.scrollWidth - element.clientWidth);
      expect(overflow).toBeLessThanOrEqual(0);
    });
  }
}
