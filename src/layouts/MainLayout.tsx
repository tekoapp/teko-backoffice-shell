import { useMemo, useState } from 'react';
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router';
import {
  AppShell,
  BrandLogo,
  BrandSelector,
  Button,
  CommandPalette,
  Icon,
  LocaleSwitcher,
  Sidebar,
  ThemeToggle,
  Topbar,
  UserMenu,
  useTheme,
  prepareNavItems,
  type UserMenuItem,
} from '@konnectere/ui';
import type { NavItem } from '@konnectere/contracts';
import { authPaths, useSession } from '@/auth';
import { useLocalizedModules } from '@/i18n/use-localized';
import { useShellT } from '@/i18n/use-shell-t';
import { buildNavigation, flattenNavigation } from '@/modules/compose';
import { useShell } from '@/shell-context';
import {
  ABOUT_ITEM,
  HOME_ITEM,
  PROFILE_PATH,
  guardianConsoleItem,
  isExternalPath,
  isPathActive,
  openExternal,
} from './nav';

/** Navegación visible para la sesión y los ítems de la paleta de comandos. */
function useNavigationModel() {
  const { session, hasPermission } = useSession();
  const navigate = useNavigate();
  const t = useShellT();
  const consoleUrl = useShell().env.GUARDIAN_CONSOLE_URL;
  // Los labels de los módulos se re-traducen al cambiar de idioma (y aplican los overrides del operador).
  const modules = useLocalizedModules();
  const navigation = useMemo<NavItem[]>(
    () => [
      { ...HOME_ITEM, label: t('nav.home') },
      ...buildNavigation(modules),
      ...(consoleUrl ? [guardianConsoleItem(consoleUrl, t('nav.guardianConsole'))] : []),
      { ...ABOUT_ITEM, label: t('nav.about') },
    ],
    [modules, t, consoleUrl],
  );
  const canSee = (item: NavItem) => item.permission === undefined || hasPermission(item.permission);

  const paletteItems = useMemo(
    () =>
      flattenNavigation(prepareNavItems(navigation, canSee)).map((item) => ({
        id: item.id,
        label: item.label,
        group: t('nav.goTo'),
        icon: item.icon ? <Icon name={item.icon} size={16} /> : undefined,
        onSelect: () =>
          isExternalPath(item.path) ? openExternal(item.path) : void navigate(item.path),
      })),
    // canSee depende de la sesión (permisos).
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [navigation, session, navigate, t],
  );
  return { navigation, canSee, paletteItems };
}

function useUserMenuItems(): UserMenuItem[] {
  const navigate = useNavigate();
  const t = useShellT();
  return [
    { id: 'profile', label: t('userMenu.profile'), onSelect: () => void navigate(PROFILE_PATH) },
  ];
}

/** Abre la paleta de búsqueda; en móvil queda solo la lupa. */
function SearchButton({ onOpen }: { onOpen: () => void }) {
  const t = useShellT();
  return (
    <Button
      variant="outline"
      size="sm"
      className="w-full max-w-xs justify-start text-muted-foreground max-sm:w-9 max-sm:justify-center max-sm:px-0"
      aria-label={t('search.button')}
      onClick={onOpen}
    >
      <Icon name="search" size={16} />
      <span className="max-sm:sr-only">{t('search.button')}</span>
      <kbd className="ml-auto text-xs max-sm:hidden">Ctrl K</kbd>
    </Button>
  );
}

/** Layout de las rutas privadas: sidebar (navegación de los módulos), y topbar. */
export function MainLayout() {
  const { brands } = useTheme();
  const { session, logout } = useSession();
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const [paletteOpen, setPaletteOpen] = useState(false);
  const { navigation, canSee, paletteItems } = useNavigationModel();

  const userItems = useUserMenuItems();

  const signOut = async () => {
    void navigate(authPaths.loggedOut);
    await logout();
  };

  const name = session?.displayName ?? session?.username ?? '';

  return (
    <AppShell
      sidebar={
        <Sidebar
          items={navigation}
          canSee={canSee}
          isActive={(path) => isPathActive(pathname, path)}
          renderLink={({ item, className, children, onClick }) =>
            isExternalPath(item.path) ? (
              <a
                href={item.path}
                target="_blank"
                rel="noopener noreferrer"
                className={className}
                onClick={onClick}
              >
                {children}
              </a>
            ) : (
              <NavLink
                to={item.path}
                end={item.path === '/'}
                className={className}
                onClick={onClick}
              >
                {children}
              </NavLink>
            )
          }
        />
      }
      header={
        <Topbar
          // En móvil la barra no entra: se muestra solo el isotipo y se angosta el selector de idioma.
          logo={<BrandLogo className="max-sm:[&>span]:sr-only" />}
          search={<SearchButton onOpen={() => setPaletteOpen(true)} />}
          brandSelector={brands.length > 1 ? <BrandSelector /> : null}
          actions={<LocaleSwitcher className="max-sm:w-28" />}
          themeToggle={<ThemeToggle />}
          userMenu={
            <UserMenu
              user={{
                name,
                ...(session?.email ? { email: session.email } : {}),
                ...(session?.avatarUrl ? { avatarUrl: session.avatarUrl } : {}),
              }}
              items={userItems}
              // Se navega a la pantalla pública antes de limpiar la sesión: así RequireAuth no redirige al login. Con endSessionUrl el runtime de sesión sale al IdP.
              onLogout={() => void signOut()}
            />
          }
        />
      }
    >
      <Outlet />
      <CommandPalette open={paletteOpen} onOpenChange={setPaletteOpen} items={paletteItems} />
    </AppShell>
  );
}
