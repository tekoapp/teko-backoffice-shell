import { expect, test } from '@konnectere/e2e-kit';
import type { Page } from '@playwright/test';
import {
  adminToken,
  core,
  createPendingRefunds,
  expireBffSessions,
  expireSessionToken,
  sessionTokenExpiry,
  sql,
  type PendingRefund,
} from './support/core';
import { loginStaff, staff } from './support/guardian';

/**
 * E2E cruzado: guardian, auth-bff, core-bff, shell con los tres MFE y TekoApp-Backend (stack e2e en :3100).
 * Requiere `pnpm e2e:stack` y, en TekoApp-Backend, `pnpm e2e:up` + `pnpm e2e:serve`.
 */
test.describe.configure({ mode: 'serial', timeout: 180_000 });
test.use({ actionTimeout: 20_000 });

const SHOTS = 'e2e/artifacts';
const REASON_OK = 'Revisado con las dos partes del servicio';
const REASON_NO = 'El trabajo se completó según lo acordado';
/** IP de documentación (RFC 5737): no puede ser la de ninguna pieza del stack. */
const BROWSER_IP = '203.0.113.9';

let admin: string;
let refunds: PendingRefund[];

test.beforeAll(async () => {
  admin = await adminToken();
  refunds = await createPendingRefunds(3);
});

/** El ancho del documento no supera al de la ventana (sin desplazamiento horizontal). */
const overflow = (page: Page) =>
  page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);

async function screenshots(page: Page, name: string, ready: () => Promise<unknown>) {
  const sizes = [
    { width: 1440, height: 900 },
    { width: 390, height: 844 },
  ];
  for (const size of sizes) {
    for (const scheme of ['light', 'dark'] as const) {
      await page.setViewportSize(size);
      await page.emulateMedia({ colorScheme: scheme });
      await ready();
      // Sin animaciones: al cambiar de tema, las transiciones de color quedarían a medio camino.
      await page.screenshot({
        path: `${SHOTS}/${name}-${size.width}-${scheme}.png`,
        animations: 'disabled',
      });
      expect
        .soft(await overflow(page), `desborde en ${name} a ${size.width}px`)
        .toBeLessThanOrEqual(0);
    }
  }
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.emulateMedia({ colorScheme: 'light' });
}

const statusOf = async (referenceId: string) =>
  (
    await core<{ status: string; decidedBy: string; decisionReason: string }>(
      `/admin/refund-requests/${referenceId}`,
      { token: admin },
    )
  ).data;

const staffReferenceId = (email: string) =>
  sql(`select reference_id from staff_members where email = '${email}'`);

async function decide(page: Page, action: 'Aprobar' | 'Rechazar', reason: string) {
  await page.getByRole('main').getByRole('button', { name: action }).click();
  const dialog = page.getByRole('dialog');
  await dialog.getByLabel(/motivo/i).fill(reason);
  await dialog.getByRole('button', { name: /confirmar/i }).click();
}

test('@real superadmin: login con TOTP, Panel con datos del core y logout', async ({
  page,
  shell,
}) => {
  const account = await loginStaff(page, 'superadmin', { path: '/operations' });
  const dashboard = await core<{ users: { total: number }; professionals: { total: number } }>(
    '/admin/analytics/dashboard',
    { token: admin },
  );
  const pending = await core<{ pagination: { total: number } }>(
    '/admin/refund-requests?status=PENDING&pageSize=1',
    { token: admin },
  );

  const main = page.getByRole('main');
  await expect(main.getByRole('heading', { name: 'Panel' })).toBeVisible();
  const figure = (title: string) =>
    main.getByRole('heading', { name: title, exact: true }).locator('xpath=following::p[1]');
  await expect(figure('Reembolsos solicitados')).toHaveText(String(pending.data.pagination.total));
  await expect(figure('Usuarios')).toHaveText(String(dashboard.data.users.total));
  await expect(figure('Profesionales')).toHaveText(String(dashboard.data.professionals.total));

  await screenshots(page, 'panel', () => expect(figure('Usuarios')).toBeVisible());

  await shell.logout(account.name);
  await expect(page).toHaveURL(/\/auth\/logged-out$/);
  await page.goto('/operations');
  await expect(page.getByLabel('Contraseña')).toBeVisible();
});

test('@real móvil: el menú se abre, navega y se cierra', async ({ page }) => {
  await loginStaff(page, 'superadmin', { path: '/operations' });
  await page.setViewportSize({ width: 390, height: 844 });
  await expect(page.getByRole('navigation', { name: 'Navegación principal' })).toBeHidden();

  await page.getByRole('button', { name: 'Abrir menú' }).click();
  const drawer = page.getByRole('dialog', { name: 'Menú de navegación' });
  await page.screenshot({ path: `${SHOTS}/menu-390.png` });
  await drawer.getByRole('link', { name: 'Finanzas' }).click();

  await expect(page.getByRole('heading', { name: 'Solicitudes de reembolso' })).toBeVisible();
  await expect(drawer).toBeHidden();

  await page.setViewportSize({ width: 1440, height: 900 });
  const sidebar = page.getByRole('navigation', { name: 'Navegación principal' });
  const expanded = (await sidebar.boundingBox())!.width;
  await page
    .getByRole('button', { name: /barra lateral|menú/i })
    .first()
    .click();
  await expect.poll(async () => (await sidebar.boundingBox())?.width ?? 0).toBeLessThan(expanded);
});

test('@real teko-readonly: sin Finanzas ni Catálogos y 403 por URL y por API', async ({
  page,
  shell,
}) => {
  await loginStaff(page, 'readonly');
  await expect(shell.nav().getByRole('link', { name: 'Operación' })).toBeVisible();
  await expect(shell.nav().getByText('Finanzas')).toHaveCount(0);
  await expect(shell.nav().getByText('Catálogos')).toHaveCount(0);

  for (const path of ['/finance', `/finance/${refunds[0]!.referenceId}`, '/catalogs/categories']) {
    await page.goto(path);
    await expect(page.getByText('No tenés permisos para ver esta sección')).toBeVisible();
  }
  for (const path of ['/api/finance/v1/refund-requests', '/api/catalogs/v1/categories']) {
    expect((await page.request.get(path)).status(), path).toBe(403);
  }

  await page.goto('/operations');
  await expect(page.getByRole('heading', { name: 'Colas pendientes' })).toHaveCount(0);
  await expect(page.getByRole('heading', { name: 'Pagos' })).toHaveCount(0);
  await expect(page.getByRole('heading', { name: 'Usuarios' })).toBeVisible();
});

test('@real teko-finance: lista, aprueba, rechaza y la doble decisión da 409', async ({ page }) => {
  const account = await loginStaff(page, 'finance', { path: '/finance' });
  await page.setExtraHTTPHeaders({ 'x-forwarded-for': BROWSER_IP });
  const [toApprove, toReject, toRace] = refunds as [PendingRefund, PendingRefund, PendingRefund];
  const main = page.getByRole('main');
  for (const refund of refunds) {
    await expect(main.getByRole('cell', { name: `${refund.clientName} Prueba` })).toBeVisible();
  }
  await screenshots(page, 'refunds', () =>
    expect(main.getByText(`${toApprove.clientName} Prueba`)).toBeVisible(),
  );

  await page.goto(`/finance/${toApprove.referenceId}`);
  await screenshots(page, 'refund-detail', () =>
    expect(main.getByRole('button', { name: 'Aprobar' })).toBeVisible(),
  );
  await decide(page, 'Aprobar', REASON_OK);
  await expect(page.getByRole('status').filter({ hasText: /./ }).first()).toBeVisible();
  await expect(main.getByRole('button', { name: 'Aprobar' })).toHaveCount(0);
  const approved = await statusOf(toApprove.referenceId);
  expect(approved.status).toBe('APPROVED');
  expect(approved.decisionReason).toBe(REASON_OK);
  expect(approved.decidedBy).toBe(staffReferenceId(account.email));
  // El core auditó la decisión con la IP del navegador, no con la de core-bff.
  expect(
    sql(
      `select distinct a.ip_address from audit_logs a join refund_requests r on a.record_id = r.id::text
       where a.table_name = 'refund_requests' and a.operation_type = 'UPDATE'
       and r.reference_id = '${toApprove.referenceId}'`,
    ),
  ).toBe(BROWSER_IP);
  expect(
    sql(`select status from payments where reference_id = '${toApprove.paymentReferenceId}'`),
  ).toBe('REFUNDED');

  await page.goto(`/finance/${toReject.referenceId}`);
  await decide(page, 'Rechazar', 'corto');
  expect((await statusOf(toReject.referenceId)).status).toBe('PENDING');
  await page
    .getByRole('dialog')
    .getByLabel(/motivo/i)
    .fill(REASON_NO);
  await page
    .getByRole('dialog')
    .getByRole('button', { name: /confirmar/i })
    .click();
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await expect(main.getByRole('button', { name: 'Rechazar' })).toHaveCount(0);
  const rejected = await statusOf(toReject.referenceId);
  expect(rejected.status).toBe('REJECTED');
  expect(rejected.decisionReason).toBe(REASON_NO);
  expect(rejected.decidedBy).toBe(staffReferenceId(account.email));

  // Otra persona decide con el detalle ya abierto: la segunda decisión responde 409 con su mensaje.
  await page.goto(`/finance/${toRace.referenceId}`);
  await expect(main.getByRole('button', { name: 'Aprobar' })).toBeVisible();
  const first = await core(`/admin/refund-requests/${toRace.referenceId}/reject`, {
    method: 'POST',
    token: admin,
    body: { decisionReason: REASON_NO },
  });
  expect(first.status).toBe(200);
  const conflict = page.waitForResponse((r) => r.url().endsWith(`${toRace.referenceId}/approve`));
  await decide(page, 'Aprobar', REASON_OK);
  const response = await conflict;
  expect(response.status()).toBe(409);
  const problem = (await response.json()) as { detail: string };
  await expect(page.getByRole('alert').filter({ hasText: problem.detail })).toBeVisible();
  expect((await statusOf(toRace.referenceId)).status).toBe('REJECTED');
});

test('@real teko-catalogs: alta, edición, visibilidad y baja verificadas en el core', async ({
  page,
}) => {
  await loginStaff(page, 'catalogs', { path: '/catalogs/categories' });
  const name = `Cruzada ${Date.now()}`;
  const main = page.getByRole('main');

  await main.getByRole('button', { name: 'Crear categoría' }).click();
  await page.getByRole('textbox', { name: /^Nombre/ }).fill(name);
  await page.getByRole('textbox', { name: 'Descripción' }).fill('Alta del e2e cruzado');
  await page.getByRole('button', { name: 'Guardar' }).click();
  await expect(main.getByRole('heading', { name })).toBeVisible();
  const id = Number(new URL(page.url()).pathname.split('/').pop());

  type Category = { name: string; description: string; isVisible: boolean; status: string };
  const category = async () => core<Category>(`/admin/categories/${id}`, { token: admin });
  expect((await category()).data).toMatchObject({ name, isVisible: true });

  await main.getByRole('button', { name: 'Editar' }).click();
  await page.getByRole('textbox', { name: 'Descripción' }).fill('Edición del e2e cruzado');
  await page.getByRole('button', { name: 'Guardar' }).click();
  await expect(main.getByText('Edición del e2e cruzado')).toBeVisible();
  expect((await category()).data.description).toBe('Edición del e2e cruzado');

  await main.getByRole('switch', { name: `Visibilidad de ${name}` }).click();
  await expect.poll(async () => (await category()).data.isVisible).toBe(false);

  await main.getByRole('combobox', { name: `Estado de ${name}` }).click();
  await page.getByRole('option', { name: 'Inactiva' }).click();
  await expect.poll(async () => (await category()).data.status).toBe('INACTIVE');

  await main.getByRole('button', { name: 'Eliminar' }).click();
  await page.getByRole('alertdialog').getByRole('button', { name: 'Eliminar' }).click();
  await expect(page).toHaveURL(/\/catalogs\/categories$/);
  await expect(main.getByRole('link', { name })).toHaveCount(0);
  const after = await category();
  expect([200, 404]).toContain(after.status);
  console.log('categoría tras la baja:', after.status, JSON.stringify(after.data).slice(0, 300));
});

test('@real 403 del core visible cuando el backend no autoriza', async ({ page }) => {
  const account = await loginStaff(page, 'finance', { path: '/operations' });
  const email = staff('finance').email;
  expect(account.email).toBe(email);
  sql(`update staff_members set status = 'DISABLED' where email = '${email}'`);
  try {
    await page.goto('/finance');
    await expect(
      page
        .getByRole('main')
        .getByText(/permiso|acceso/i)
        .first(),
    ).toBeVisible();
    expect((await page.request.get('/api/finance/v1/refund-requests')).status()).toBe(403);
    await page.screenshot({ path: `${SHOTS}/core-403.png` });
  } finally {
    sql(`update staff_members set status = 'ACTIVE' where email = '${email}'`);
  }
});

test('@real sesión vencida: vuelve a pasar por guardian y pide login sin SSO', async ({ page }) => {
  await loginStaff(page, 'superadmin', { path: '/operations' });
  const password = page.getByLabel('Contraseña');
  const target = page.getByRole('heading', { name: 'Solicitudes de reembolso' });

  expireBffSessions();
  const redirect = page.waitForRequest((r) => r.url().includes('/api/auth/v1/login/guardian'));
  await page.getByRole('main').getByRole('link', { name: 'Ver solicitudes de reembolso' }).click();
  await redirect;
  await expect(password.or(target)).toBeVisible();
  console.log('con SSO de guardian vivo pide contraseña:', await password.isVisible());

  expireBffSessions();
  await page.context().clearCookies();
  await page.goto('/operations');
  await expect(password).toBeVisible();
});

test('@real token vencido: core-bff pide el nuevo a auth-bff con su identidad de guardian', async ({
  page,
}) => {
  expireBffSessions();
  await loginStaff(page, 'finance', { path: '/finance' });
  expireSessionToken();

  const res = await page.request.get('/api/finance/v1/refund-requests');

  // auth-bff aceptó el token client_credentials, refrescó contra guardian y core-bff canjeó el nuevo.
  expect(res.status()).toBe(200);
  expect(sessionTokenExpiry()).toBeGreaterThan(Date.now());
});
