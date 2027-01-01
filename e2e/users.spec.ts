/**
 * Suite: restablecer MFA desde la pantalla de usuarios, sobre el shell simulado con MSW y la identidad de TekoApp
 * Casos: CP-BO-MFA-001..002
 * Tipo: e2e + capturas   Prioridad: P1
 * Precondiciones: build con `VITE_MOCKS=true` (lo arma playwright.config.ts) y sesión sembrada.
 */
import { expect, expectA11y, test } from '@konnectere/e2e-kit';

const SHOTS = 'test/qa/informes/artefactos/user-mfa-reset';

test.use({ locale: 'es-PY', sessionMock: 'msw', sessionPermissions: ['platform:admin'] });

const SIZES = [
  { name: '1440', width: 1440, height: 900 },
  { name: '390', width: 390, height: 844 },
];

for (const size of SIZES) {
  for (const scheme of ['light', 'dark'] as const) {
    test(`restablece el MFA en ${size.name} ${scheme}`, async ({ page }) => {
      await page.setViewportSize(size);
      await page.emulateMedia({ colorScheme: scheme, reducedMotion: 'reduce' });
      await page.goto('/operations/users');
      await page.getByLabel('Nombre o correo').fill('ana.ben');
      const reset = page.getByRole('button', { name: 'Restablecer MFA' });
      await expect(reset).toBeVisible();
      await expectA11y(page);

      await reset.click();
      const dialog = page.getByRole('dialog');
      await dialog.getByLabel('Motivo').fill('Perdió el teléfono; identidad verificada');
      await page.screenshot({
        path: `${SHOTS}/dialog-${size.name}-${scheme}.png`,
        animations: 'disabled',
      });
      await dialog.getByRole('button', { name: 'Restablecer' }).click();

      await expect(page.getByText(/Se restableció la verificación/)).toBeVisible();
    });
  }
}
