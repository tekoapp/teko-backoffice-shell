import { expect, test } from '@konnectere/e2e-kit';
import { loginStaff } from './support/guardian';

// Smoke contra guardian y auth-bff reales (`pnpm e2e:stack` y `pnpm e2e:real`). El core-bff no hace falta: las
// pantallas se comprueban por su título, no por sus datos.
// Margen para el TOTP (puede esperar el siguiente paso de 30 s) y para máquinas lentas.
test.describe.configure({ mode: 'serial', timeout: 120_000 });

test('@real staff: login con TOTP, Panel y logout en guardian', async ({ page, shell }) => {
  const account = await loginStaff(page, 'superadmin', { path: '/operations' });

  await expect(page.getByRole('heading', { name: 'Panel' })).toBeVisible();

  // El menú muestra el correo: es el nombre que la sesión tiene para este proveedor.
  await shell.logout(account.email);
  await expect(page).toHaveURL(/\/auth\/logged-out$/);
  await expect(page.getByRole('heading', { name: 'Sesión cerrada' })).toBeVisible();

  // Sin sesión en ningún lado: entrar de nuevo vuelve a pedir la contraseña en guardian.
  await page.goto('/about');
  await expect(page.getByLabel('Contraseña')).toBeVisible();
});

test('@real teko-lectura: ve Operación y no accede a Finanzas', async ({ page, shell }) => {
  await loginStaff(page, 'readonly');

  await expect(shell.nav().getByRole('link', { name: 'Operación' })).toBeVisible();
  await expect(shell.nav().getByText('Finanzas')).toHaveCount(0);
  await expect(shell.nav().getByText('Catálogos')).toHaveCount(0);

  await page.goto('/finance');
  await expect(page.getByText('No tenés permisos para ver esta sección')).toBeVisible();
});
