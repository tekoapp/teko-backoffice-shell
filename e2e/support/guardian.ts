import { expect, type Page } from '@playwright/test';
import { readFileSync } from 'node:fs';
import { nextTotp } from '../../scripts/guardian/totp.mjs';
import { readUsedSteps, writeUsedSteps } from '../../scripts/guardian/state.mjs';

export type StaffKey = 'superadmin' | 'finance' | 'catalogs' | 'readonly';

export interface StaffAccount {
  email: string;
  name: string;
  password: string;
  totpSecret: string;
}

/** Usuario de e2e creado por `pnpm e2e:stack`. */
export function staff(key: StaffKey): StaffAccount {
  const state = JSON.parse(
    readFileSync(new URL('../.state/guardian.json', import.meta.url), 'utf8'),
  ) as { users?: Partial<Record<StaffKey, StaffAccount>> };
  const account = state.users?.[key];
  if (!account?.totpSecret) throw new Error(`falta el usuario «${key}»: correr pnpm e2e:stack`);
  return account;
}

/**
 * Entra desde la app: el login automático lleva a guardian, donde se completan contraseña y TOTP (sin repetir nunca un
 * paso de 30 s). Termina de vuelta en la app; con `storageState` guarda la sesión para reutilizarla.
 */
export async function loginStaff(
  page: Page,
  key: StaffKey,
  options: { path?: string; storageState?: string } = {},
): Promise<StaffAccount> {
  const account = staff(key);
  await page.goto(options.path ?? '/');
  await page.getByLabel('Correo electrónico').fill(account.email);
  await page.getByLabel('Contraseña').fill(account.password);
  await page.getByRole('button', { name: 'Ingresar', exact: true }).click();

  await expect(page.getByRole('heading', { name: 'Verificación en dos pasos' })).toBeVisible();
  const used = readUsedSteps();
  const code = await nextTotp(account.totpSecret, used);
  writeUsedSteps(used);
  await page.getByLabel('Código', { exact: true }).fill(code);
  await page.getByRole('button', { name: 'Verificar' }).click();

  await expect(page.getByRole('navigation', { name: 'Navegación principal' })).toBeVisible();
  if (options.storageState) await page.context().storageState({ path: options.storageState });
  return account;
}
