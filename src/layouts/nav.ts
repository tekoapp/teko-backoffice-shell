import type { NavItem } from '@konnectere/contracts';
import { authPaths } from '@/auth';

export const PROFILE_PATH = authPaths.profile;
export const LOGIN_PATH = authPaths.login;

/** Entradas propias del shell (no de negocio): inicio y acerca de. */
export const HOME_ITEM: NavItem = {
  id: 'shell-home',
  label: 'Inicio',
  path: '/',
  icon: 'home',
  order: -1000,
};
export const ABOUT_ITEM: NavItem = {
  id: 'shell-about',
  label: 'Acerca de',
  path: '/about',
  icon: 'file-text',
  order: 1_000_000,
};

export function isPathActive(pathname: string, path: string): boolean {
  if (path === '/') return pathname === '/';
  return pathname === path || pathname.startsWith(`${path}/`);
}

/** Enlace externo a la consola de guardian (alta de staff y roles). Solo para `platform:admin`. */
export function guardianConsoleItem(url: string, label: string): NavItem {
  return {
    id: 'shell-guardian-console',
    label,
    path: url,
    icon: 'shield',
    order: 900_000,
    permission: 'platform:admin',
  };
}

export const isExternalPath = (path: string): boolean => /^https?:\/\//.test(path);

export function openExternal(url: string): void {
  window.open(url, '_blank', 'noopener,noreferrer');
}
